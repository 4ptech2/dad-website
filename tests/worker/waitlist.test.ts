import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { parse } from 'node-html-parser';
import { givesItAway } from '../support/settings.ts';
import { madeUp, type Running, startWorker } from '../support/worker.ts';

const busyText = 'Too many tries from this network. Wait ten minutes, or write to hello@example.com.';

const person = {
  full_name: 'Asha Example',
  phone: '98765 43210',
  email: 'asha@example.com',
  area: 'Sector 65',
  age_confirmed: 'yes',
  contact_consent: 'yes',
  notice_version: '1',
  leave_empty: '',
};
type Changes = Record<string, string | string[] | undefined>;

let site: Running;
let address = 0;

beforeAll(async () => {
  site = await startWorker('worker-waitlist');
});
afterAll(() => site.stop());
beforeEach(async () => {
  await site.db.batch(['applications', 'tries', 'admin_events'].map((table) => site.db.prepare(`DELETE FROM ${table}`)));
  Object.assign(site.outside, { botCheck: 'pass', checked: [], logs: [], strangers: [] });
  address += 1;
});
afterEach(() => {
  expect(site.outside.strangers).toEqual([]);
});

function body(changes: Changes = {}): string {
  const form = new URLSearchParams();
  for (const [name, value] of Object.entries({ ...person, ...changes })) {
    for (const each of [value ?? []].flat()) form.append(name, each);
  }
  return form.toString();
}

const headers = (more: Record<string, string> = {}) => ({
  origin: 'https://club.test',
  'content-type': 'application/x-www-form-urlencoded',
  'cf-connecting-ip': `203.0.113.${address}`,
  ...more,
});

/** Sent by the page's script. */
const send = (changes: Changes = {}, more: Record<string, string> = {}) =>
  site.fetch('/api/waitlist', { method: 'POST', headers: headers({ accept: 'application/json', ...more }), body: body({ 'cf-turnstile-response': 'a token', ...changes }) });

/** Sent by the browser itself, when the page's script isn't running. */
const post = (changes: Changes = {}, more: Record<string, string> = {}) =>
  site.fetch('/api/waitlist', { method: 'POST', headers: headers({ accept: 'text/html,*/*;q=0.8', 'sec-fetch-mode': 'navigate', ...more }), body: body(changes) });

const saved = async () => (await site.db.prepare('SELECT * FROM applications ORDER BY created_at, rowid').all<Record<string, unknown>>()).results;

describe('a correct form (T1)', () => {
  test('is saved once, with what people agreed to and when', async () => {
    const before = new Date().toISOString();
    const answer = await send({
      whatsapp_opt_in: 'yes',
      games: ['Chess', 'Roulette'],
      utm_source: 'instagram',
      utm_medium: 'paid',
      utm_campaign: 'opening',
    });

    expect(answer.status).toBe(201);
    expect(await answer.json()).toEqual({ ok: true });
    const rows = await saved();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      status: 'new',
      full_name: 'Asha Example',
      phone_e164: '+919876543210',
      email: 'asha@example.com',
      area: 'Sector 65',
      games: '["Chess"]',
      age_confirmed: 1,
      whatsapp_opt_in: 1,
      notice_version: '1',
      source: 'instagram',
      medium: 'paid',
      campaign: 'opening',
      needs_review: 0,
      duplicate_of: null,
      notes: '',
      owner_told: 0,
    });
    const { id, created_at, updated_at, status_at, contact_consent_at } = rows[0] as Record<string, string>;
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    expect(created_at! >= before && created_at! <= new Date().toISOString()).toBe(true);
    expect([updated_at, status_at, contact_consent_at]).toEqual([created_at, created_at, created_at]);
  });

  test('works as a normal post without JavaScript, and lands on /welcome', async () => {
    const answer = await post();
    expect(answer.status).toBe(303);
    expect(answer.headers.get('location')).toBe('/welcome');
    // No script means no bot check, so a person has a look at it.
    expect(await saved()).toMatchObject([{ full_name: 'Asha Example', needs_review: 1 }]);
    expect(site.outside.checked).toEqual([]);
  });
});

test.each(['98765 43210', '+91-98765-43210', '09876543210'])('the number %s is saved the same way (T3)', async (phone) => {
  expect((await send({ phone })).status).toBe(201);
  expect(await saved()).toMatchObject([{ phone_e164: '+919876543210' }]);
});

describe('a form with slips is refused, and nothing is saved', () => {
  test.each([
    ['full_name', { full_name: '' }, 'Enter your full name.'],
    ['phone', { phone: '12345' }, 'Enter a 10-digit Indian mobile number, or include the country code.'],
    ['email', { email: 'asha' }, 'Enter an email address, like name@example.com.'],
    ['area', { area: '' }, 'Enter your sector or area, like Sector 65.'],
    // T4: also when someone calls the server directly.
    ['age_confirmed', { age_confirmed: undefined }, 'You must be 18 or over to join.'],
    ['contact_consent', { contact_consent: undefined }, 'We need your permission to contact you.'],
  ])('%s', async (field, changes, message) => {
    const answer = await send(changes);
    expect(answer.status).toBe(422);
    expect(await answer.json()).toEqual({ errors: { [field]: message } });
    expect(await saved()).toEqual([]);
  });

  test('without JavaScript, the form comes back with the messages, and what was typed is still there (T2)', async () => {
    const answer = await post({ phone: '12345', area: '', full_name: 'Zoë "Z" <b>Example</b>', whatsapp_opt_in: 'yes', games: 'Bridge', utm_source: 'instagram' });
    expect(answer.status).toBe(422);
    expect(answer.headers.get('content-type')).toContain('text/html');
    expect(answer.headers.get('cache-control')).toBe('no-store');

    const page = parse(await answer.text());
    const field = (name: string) => page.querySelector(`form [name="${name}"]`);
    expect(page.querySelector('[role="alert"]')?.text.trim()).toBe('Check the details marked below.');
    expect(field('full_name')?.getAttribute('value')).toBe('Zoë "Z" <b>Example</b>');
    expect(field('phone')?.getAttribute('value')).toBe('12345');
    expect(field('phone')?.getAttribute('aria-invalid')).toBe('true');
    expect(page.querySelector(`#${field('phone')?.getAttribute('aria-describedby')}`)?.text.trim()).toBe('Enter a 10-digit Indian mobile number, or include the country code.');
    expect(field('email')?.getAttribute('aria-invalid')).toBeUndefined();
    expect(field('phone')?.hasAttribute('autofocus')).toBe(true);
    expect(page.querySelectorAll('[autofocus]')).toHaveLength(1);
    expect(field('age_confirmed')?.hasAttribute('checked')).toBe(true);
    expect(page.querySelector('[name="games"][value="Bridge"]')?.hasAttribute('checked')).toBe(true);
    expect(page.querySelector('[name="games"][value="Chess"]')?.hasAttribute('checked')).toBe(false);
    expect(field('utm_source')?.getAttribute('value')).toBe('instagram');
    expect(field('notice_version')?.getAttribute('value')).toBe('1');
    expect(page.querySelector('form')?.getAttribute('action')).toBe('/api/waitlist');
    expect(page.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex');
    expect(await saved()).toEqual([]);
  });
});

test('a page made for one person keeps the club’s address private too, until it opens (T18)', async () => {
  const page = await (await post({ phone: '12345' })).text();
  expect(page).toContain('Check the details marked below.');
  expect(page).not.toMatch(givesItAway);
});

test('the same number twice gives the same answer, and a second row linked to the first (T5)', async () => {
  const first = await send();
  const second = await send({ full_name: 'Someone Else', email: 'else@example.com', phone: '+91 98765 43210' });
  expect([second.status, await second.text()]).toEqual([first.status, await first.text()]);

  const [older, newer] = await saved();
  expect(older).toMatchObject({ full_name: 'Asha Example', email: 'asha@example.com', duplicate_of: null });
  expect(newer).toMatchObject({ full_name: 'Someone Else', duplicate_of: older!.id });

  // What the club wrote about them stays with them, and joining again doesn't count as the club's own contact.
  await site.db.prepare(`UPDATE applications SET status = 'contacted', status_at = '2027-01-01T00:00:00.000Z', updated_at = '2027-01-02T00:00:00.000Z', notes = 'Called.'`).run();
  await send({ full_name: 'A Third' });
  expect((await saved())[2]).toMatchObject({ duplicate_of: older!.id, status: 'contacted', status_at: '2027-01-01T00:00:00.000Z', updated_at: '2027-01-02T00:00:00.000Z', notes: 'Called.' });
});

describe('the bot check never costs a real entry (T6)', () => {
  test('a pass is checked with Cloudflare', async () => {
    await send({ 'cf-turnstile-response': 'the token' });
    expect(site.outside.checked.map((form) => Object.fromEntries(form))).toEqual([{ secret: madeUp.TURNSTILE_SECRET_KEY, response: 'the token' }]);
  });

  test.each(['fail', 'down', 'never answers'] as const)('when it says “%s”, the entry is saved and marked for review', async (botCheck) => {
    site.outside.botCheck = botCheck;
    expect((await send()).status).toBe(201);
    expect(await saved()).toMatchObject([{ needs_review: 1 }]);
  });

  test('when it was blocked and there is no token, the entry is saved and marked for review', async () => {
    expect((await send({ 'cf-turnstile-response': undefined })).status).toBe(201);
    expect(await saved()).toMatchObject([{ needs_review: 1 }]);
  });
});

test('with the trap field filled in, it looks as if it worked and nothing is saved (T7)', async () => {
  const answer = await send({ leave_empty: 'https://spam.example' });
  expect([answer.status, await answer.json()]).toEqual([201, { ok: true }]);
  expect((await post({ leave_empty: 'x' })).headers.get('location')).toBe('/welcome');
  expect(await saved()).toEqual([]);
});

describe('too many tries', () => {
  test('the 21st request in ten minutes from one address is refused (T8)', async () => {
    for (let i = 0; i < 20; i++) expect((await send({ phone: '12345' })).status, `request ${i + 1}`).toBe(422);
    const answer = await send();
    expect(answer.status).toBe(429);
    expect(await answer.json()).toEqual({ message: busyText });
    expect(await saved()).toEqual([]);

    const page = await post();
    expect(page.status).toBe(429);
    const html = parse(await page.text());
    expect(html.querySelector('[role="alert"]')?.text.trim()).toBe(busyText);
    expect(html.querySelector('[role="alert"] a')?.getAttribute('href')).toBe('mailto:hello@example.com');
    expect(html.querySelector('[name="full_name"]')?.getAttribute('value')).toBe('Asha Example');

    expect((await send({}, { 'cf-connecting-ip': '198.51.100.9' })).status, 'someone else').toBe(201);
  });

  test('ten minutes later it works again, even for someone who kept trying', async () => {
    for (let i = 0; i < 25; i++) await send({ phone: '12345' });
    await site.db.prepare('UPDATE tries SET at = at - 600001').run();
    expect((await send()).status).toBe(201);
    expect((await site.db.prepare('SELECT count(*) AS n FROM tries').first<{ n: number }>())?.n, 'old ones are gone').toBe(1);
  });

  test('a phone on IPv6 can’t get round it by changing the second half of its address', async () => {
    for (let i = 0; i < 20; i++) await send({ phone: '12345' }, { 'cf-connecting-ip': `2001:db8:1:2::${i + 1}` });
    expect((await send({}, { 'cf-connecting-ip': '2001:db8:1:2:9:9:9:9' })).status).toBe(429);
    expect((await send({}, { 'cf-connecting-ip': '2001:db8:1:3::1' })).status).toBe(201);
  });

  test('the fourth entry in a day for one number is refused with the same words, whoever sends it', async () => {
    for (let i = 0; i < 3; i++) expect((await send({}, { 'cf-connecting-ip': `198.51.100.${i}` })).status).toBe(201);
    const answer = await send({}, { 'cf-connecting-ip': '198.51.100.77' });
    expect([answer.status, await answer.json()]).toEqual([429, { message: busyText }]);
    expect(await saved()).toHaveLength(3);

    await site.db.prepare("UPDATE applications SET created_at = strftime('%Y-%m-%dT%H:%M:%fZ', created_at, '-1 day')").run();
    expect((await send()).status, 'a day later').toBe(201);
  });
});

describe('requests that don’t come from the form', () => {
  test.each([
    ['another site', { origin: 'https://evil.example' }],
    ['a page that hides where it is', { origin: 'null' }],
    ['a different address of the same name', { origin: 'http://club.test' }],
  ])('%s is refused', async (_, more) => {
    expect((await send({}, more)).status).toBe(403);
    expect((await post({}, more)).status).toBe(403);
    expect(await saved()).toEqual([]);
  });

  test('one that doesn’t say where it comes from is refused', async () => {
    const silent = Object.entries(headers({ accept: 'application/json' })).filter(([name]) => name !== 'origin');
    expect((await site.fetch('/api/waitlist', { method: 'POST', headers: Object.fromEntries(silent), body: body() })).status).toBe(403);
    expect(await saved()).toEqual([]);
  });

  test('anything over 10 KB is refused, whatever size it claims', async () => {
    expect((await send({ area: 'x'.repeat(10_300) })).status).toBe(413);
    const stream = new ReadableStream({
      start(controller) {
        for (let i = 0; i < 20; i++) controller.enqueue(new TextEncoder().encode(`a${i}=${'x'.repeat(1000)}&`));
        controller.close();
      },
    });
    const answer = await site.fetch('/api/waitlist', { method: 'POST', headers: headers({ accept: 'application/json' }), body: stream, duplex: 'half' });
    expect(answer.status).toBe(413);
    expect(await saved()).toEqual([]);
  });

  test('another kind of file is refused', async () => {
    const answer = await site.fetch('/api/waitlist', { method: 'POST', headers: headers({ accept: 'application/json', 'content-type': 'application/json' }), body: JSON.stringify(person) });
    expect(answer.status).toBe(415);
    expect(await saved()).toEqual([]);
  });

  test('opening the address goes back to the form', async () => {
    const answer = await site.fetch('/api/waitlist');
    expect([answer.status, answer.headers.get('location')]).toEqual([303, '/#waitlist']);
  });
});

test('if the database fails, people are asked to press again and lose nothing', async () => {
  await site.db.prepare('ALTER TABLE applications RENAME TO away').run();
  try {
    const answer = await send();
    expect(answer.status).toBe(500);
    const page = await post();
    expect(page.status).toBe(500);
    const html = parse(await page.text());
    expect(html.querySelector('[role="alert"]')?.text.trim()).toBe('We couldn’t save your details. Check your connection and press Join the waitlist again.');
    expect(html.querySelector('[name="phone"]')?.getAttribute('value')).toBe('98765 43210');
  } finally {
    await site.db.prepare('ALTER TABLE away RENAME TO applications').run();
  }
});

test('logs hold the entry’s ID and what happened, never who it was. The network address is kept nowhere (T14)', async () => {
  await send({}, { 'cf-connecting-ip': '203.0.113.250' });
  await send({ phone: '12345' }, { 'cf-connecting-ip': '203.0.113.250' });
  const [{ id }] = (await saved()) as [{ id: string }];

  const logs = site.outside.logs.join('\n');
  expect(logs).toContain(id);
  const tables = JSON.stringify([await saved(), (await site.db.prepare('SELECT * FROM tries').all()).results]);
  for (const secret of ['Asha', '98765', '43210', 'asha@example.com', 'Sector 65', '203.0.113', madeUp.TURNSTILE_SECRET_KEY]) {
    expect(logs, secret).not.toContain(secret);
  }
  expect(tables).not.toContain('203.0.113');
});

describe('while the site is paused', () => {
  let paused: Running;
  beforeAll(async () => {
    paused = await startWorker('worker-paused');
  });
  afterAll(() => paused.stop());

  test('nothing is accepted', async () => {
    const init = { method: 'POST', body: body() };
    const answer = await paused.fetch('/api/waitlist', { ...init, headers: headers({ accept: 'application/json' }) });
    expect([answer.status, await answer.json()]).toEqual([503, { message: 'The waitlist is closed right now.' }]);

    const page = await paused.fetch('/api/waitlist', { ...init, headers: headers({ accept: 'text/html' }) });
    expect(page.status).toBe(503);
    expect(parse(await page.text()).querySelector('h1')?.text).toBe('The waitlist is closed right now.');
    expect((await paused.db.prepare('SELECT count(*) AS n FROM applications').first<{ n: number }>())?.n).toBe(0);
  });

  test('opening the address goes home', async () => {
    const answer = await paused.fetch('/api/waitlist');
    expect([answer.status, answer.headers.get('location')]).toEqual([303, '/']);
  });
});
