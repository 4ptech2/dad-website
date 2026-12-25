import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { type HTMLElement, parse } from 'node-html-parser';
import { add, clear } from '../support/people.ts';
import { keepsEmails, lines } from '../support/read-page.ts';
import { type Running, signIn, startWorker } from '../support/worker.ts';

let site: Running;
let token: string;
beforeAll(async () => {
  site = await startWorker('worker-waitlist');
  token = await signIn();
});
afterAll(() => site.stop());
beforeEach(() => clear(site.db));

const send = (address: string, body: Record<string, string> = {}) =>
  site.fetch(address, {
    method: 'POST',
    headers: { origin: 'https://club.test', 'content-type': 'application/x-www-form-urlencoded', 'cf-access-jwt-assertion': token },
    body: new URLSearchParams(body).toString(),
  });
const list = async (filter: Record<string, string> = {}) => parse(await (await send('/admin', filter)).text());
const rows = (page: HTMLElement) => page.querySelectorAll('[data-person]');
const names = (page: HTMLElement) => rows(page).map((row) => row.querySelector('[data-name]')?.text.trim());
/** What a row says before it is opened. */
const glance = (row: HTMLElement | undefined) =>
  row?.querySelectorAll('summary span').filter((part) => !part.querySelector('span')).map((part) => part.text.replace(/\s+/g, ' ').trim());
const act = async (action: string, body: Record<string, string>) => {
  const answer = await send(`/api/admin/${action}`, body);
  return { status: answer.status, body: (await answer.json()) as Record<string, unknown> };
};
const get = (id: string | undefined) => site.db.prepare('SELECT * FROM applications WHERE id = ?').bind(id).first<Record<string, unknown>>();
const events = async () => (await site.db.prepare('SELECT * FROM admin_events ORDER BY id').all<Record<string, unknown>>()).results;

describe('the list', () => {
  test('shows the newest first, with what the club needs at a glance', async () => {
    await add(
      site.db,
      { full_name: 'Asha Example', area: 'Sector 65', games: '["Chess","Bridge"]', created_at: '2026-12-24T13:34:00.000Z', status: 'contacted' },
      { full_name: 'Ben Example', area: 'Noida', created_at: '2026-12-24T18:45:00.000Z' },
    );
    const page = await list();
    expect(rows(page).map(glance)).toEqual([
      ['Ben Example', 'New', 'Noida', '25 Dec 2026, 00:15'],
      ['Asha Example', 'Contacted', 'Sector 65', 'Chess, Bridge', '24 Dec 2026, 19:04'],
    ]);
    expect(page.querySelector('[data-count]')?.text.trim()).toBe('2 people');
  });

  test('opened, a row has the number and email, and ways to call, write and message', async () => {
    await add(site.db, { full_name: 'Asha Example', phone_e164: '+919876543210', email: 'asha@example.com' });
    const [row] = rows(await list());
    const links = row!.querySelectorAll('a').map((link) => link.getAttribute('href'));
    expect(links).toEqual(['tel:+919876543210', 'https://wa.me/919876543210', 'mailto:asha@example.com']);
    expect(row!.text).toContain('+91 98765 43210');
    expect(row!.text).toContain('asha@example.com');
  });

  test('tells Cloudflare to leave email addresses as they are', async () => {
    expect(keepsEmails(await (await send('/admin')).text())).toBe(true);
  });

  test('shows names exactly as they were typed, whatever is in them', async () => {
    await add(site.db, { full_name: '<img src=x onerror=alert(1)>', area: '"><b>x', notes: '</textarea><b>x' });
    const page = await list();
    expect(names(page)).toEqual(['<img src=x onerror=alert(1)>']);
    expect(page.querySelectorAll('[data-person] img, [data-person] b')).toEqual([]);
  });

  test('with nobody on it, gives the link to share', async () => {
    const page = await list();
    expect(lines(page.querySelector('[data-empty]')).join(' ')).toContain('No one has joined yet. Share the link: https://club.test');
    expect(page.querySelector('[data-copy]')?.getAttribute('data-copy')).toBe('https://club.test');
  });
});

describe('finding people (T11)', () => {
  beforeEach(() =>
    add(
      site.db,
      { full_name: 'Asha Example', phone_e164: '+919876543210', email: 'asha@example.com', area: 'Sector 65', status: 'contacted', created_at: '2026-12-20T10:00:00.000Z' },
      { full_name: 'Ben Sample', phone_e164: '+447700900123', email: 'ben_s@example.org', area: 'Sector 56', created_at: '2026-12-22T18:29:00.000Z' },
      { full_name: 'Chitra 100%', phone_e164: '+919123456780', email: 'chitra@example.net', area: 'DLF Phase 5', created_at: '2026-12-22T18:30:00.000Z' },
    ),
  );

  test.each([
    ['part of a name', 'asha', ['Asha Example']],
    ['part of an email', 'example.org', ['Ben Sample']],
    ['a number the way people write it', '98765 43210', ['Asha Example']],
    ['a number with 0 in front', '098765 43210', ['Asha Example']],
    ['a number with 0091 in front', '0091 98765-43210', ['Asha Example']],
    ['part of a number', '900123', ['Ben Sample']],
    ['the end of a number', '6780', ['Chitra 100%']],
    ['a percent sign, which means only itself', '%', ['Chitra 100%']],
    ['an underscore, which means only itself', '_', ['Ben Sample']],
    ['spaces around the words', '  ben sample ', ['Ben Sample']],
    ['nobody', 'zzz', []],
  ])('search: %s', async (_, search, found) => {
    expect(names(await list({ search }))).toEqual(found);
  });

  test('a long email, and a name in another script', async () => {
    const email = `${'long'.repeat(12)}@example.com`;
    await add(site.db, { full_name: 'Long Example', email }, { full_name: 'प्रियंका चतुर्वेदी उदाहरण' });
    expect(names(await list({ search: email }))).toEqual(['Long Example']);
    expect(names(await list({ search: 'प्रियंका चतुर्वेदी उदाहरण' }))).toEqual(['प्रियंका चतुर्वेदी उदाहरण']);
  });

  test('by status', async () => {
    expect(names(await list({ status: 'contacted' }))).toEqual(['Asha Example']);
    expect(names(await list({ status: 'new' }))).toEqual(['Chitra 100%', 'Ben Sample']);
    expect(names(await list({ status: 'approved' }))).toEqual([]);
  });

  test('by area', async () => {
    expect(names(await list({ area: 'sector' }))).toEqual(['Ben Sample', 'Asha Example']);
    expect(names(await list({ area: 'Sector 65' }))).toEqual(['Asha Example']);
  });

  test('by date, counting days as they are in India', async () => {
    expect(names(await list({ from: '2026-12-23' }))).toEqual(['Chitra 100%']);
    expect(names(await list({ to: '2026-12-22' }))).toEqual(['Ben Sample', 'Asha Example']);
    expect(names(await list({ from: '2026-12-22', to: '2026-12-22' }))).toEqual(['Ben Sample']);
  });

  test('by several things at once, and the page remembers them', async () => {
    const page = await list({ search: 'example', status: 'new', area: 'dlf', from: '2026-12-01' });
    expect(names(page)).toEqual(['Chitra 100%']);
    expect(page.querySelector('[name="search"]')?.getAttribute('value')).toBe('example');
    expect(page.querySelector('[name="status"] [selected]')?.getAttribute('value')).toBe('new');
    expect(page.querySelector('[name="from"]')?.getAttribute('value')).toBe('2026-12-01');
  });

  test('when nobody matches, it says so, and doesn’t claim that no one has joined', async () => {
    expect(lines((await list({ search: 'zzz' })).querySelector('[data-empty]'))[0]).toBe('Nobody on the list matches.');
  });
});

test('a long list comes in parts, and nobody is skipped or shown twice, even when statuses change in between', async () => {
  const sameMoment = '2026-12-20T10:00:00.000Z';
  const ids = await add(site.db, ...Array.from({ length: 120 }, (_, i) => ({ full_name: `Person ${i}`, ...(i > 40 && i < 90 && { created_at: sameMoment }) })));
  const seen: (string | undefined)[] = [];
  let after = '';
  for (let part = 0; part < 3; part++) {
    const page = await list({ status: 'new', after });
    seen.push(...names(page));
    after = page.querySelector('[name="after"]')?.getAttribute('value') ?? '';
    // People already shown stop matching the filter. Counting rows would now skip as many further down.
    await site.db.prepare(`UPDATE applications SET status = 'contacted' WHERE full_name IN (${seen.slice(-10).map(() => '?').join(',')})`).bind(...seen.slice(-10)).run();
  }
  expect(after, 'no more to show').toBe('');
  expect(seen).toHaveLength(ids.length);
  expect(new Set(seen).size).toBe(ids.length);
});

describe('someone who joined more than once', () => {
  const phone_e164 = '+919876543210';

  test('is one row, under the first entry, with the others inside. A new entry brings them back to the top', async () => {
    const [first] = await add(site.db, { full_name: 'Asha Example', phone_e164, created_at: '2026-12-01T10:00:00.000Z', status: 'contacted', notes: 'Called.' });
    await add(site.db, { full_name: 'Ben Example', created_at: '2026-12-10T10:00:00.000Z' });
    await add(site.db, { full_name: 'A. Example', email: 'other@example.com', phone_e164, created_at: '2026-12-20T10:00:00.000Z', status: 'contacted', notes: 'Called.', duplicate_of: first });
    const page = await list();
    expect(names(page)).toEqual(['Asha Example', 'Ben Example']);
    const [row] = rows(page);
    expect(glance(row)).toEqual(['Asha Example', 'Contacted', 'Sector 65', '1 Dec 2026, 15:30', 'Joined 2 times, last on 20 Dec 2026, 15:30']);
    expect(row!.querySelector('textarea')?.text).toBe('Called.');
    expect(lines(row!.querySelector('[data-others]')).join(' ')).toContain('A. Example');
    expect(page.querySelector('[data-count]')?.text.trim()).toBe('2 people');
  });

  test('is found by what they wrote in any of their entries', async () => {
    await add(site.db, { full_name: 'Asha Example', phone_e164 }, { full_name: 'A. Example', email: 'other@example.com', phone_e164 });
    expect(names(await list({ search: 'other@' }))).toEqual(['Asha Example']);
  });
});

describe('entries that need review', () => {
  test('stay out of the list, behind their own count', async () => {
    const [unsure] = await add(site.db, { full_name: 'Unsure Example', needs_review: 1 }, { full_name: 'Asha Example' });
    const page = await list();
    expect(names(page)).toEqual(['Asha Example']);
    expect(page.querySelector('[data-review]')?.text.replace(/\s+/g, ' ').trim()).toBe('1 person needs review');
    expect(names(await list({ review: 'yes' }))).toEqual(['Unsure Example']);

    expect((await act('review', { id: unsure! })).status).toBe(200);
    expect(names(await list())).toEqual(['Asha Example', 'Unsure Example']);
    expect((await list()).querySelector('[data-review]')).toBeNull();
    expect((await events()).filter(({ action }) => action === 'review')).toMatchObject([{ application_id: unsure, actor: 'owner@example.com' }]);
  });

  test('sit with the person when one of their entries did pass, and never change what the club sees first', async () => {
    const phone_e164 = '+919876543210';
    await add(site.db, { full_name: 'Not Asha', phone_e164, needs_review: 1, created_at: '2026-12-01T10:00:00.000Z' });
    await add(site.db, { full_name: 'Asha Example', phone_e164, created_at: '2026-12-02T10:00:00.000Z' });
    const page = await list();
    expect(names(page)).toEqual(['Asha Example']);
    expect(page.querySelector('[data-review]')).toBeNull();
    expect(lines(rows(page)[0]!.querySelector('[data-others]')).join(' ')).toContain('Not Asha');
  });
});

describe('changing things', () => {
  test('what the club writes stands on every entry of the person, so deleting one of them loses nothing', async () => {
    const phone_e164 = '+919876543210';
    const [first] = await add(site.db, { phone_e164, needs_review: 1 });
    const [second] = await add(site.db, { phone_e164, duplicate_of: first });
    await act('status', { id: second!, status: 'contacted' });
    await act('note', { id: second!, notes: 'Called.' });
    expect(await get(first)).toMatchObject({ status: 'contacted', notes: 'Called.' });
    expect(await get(second)).toMatchObject({ status: 'contacted', notes: 'Called.' });
  });

  test('status: saved, dated and recorded', async () => {
    const [id] = await add(site.db, { full_name: 'Asha Example', created_at: '2026-01-01T00:00:00.000Z' });
    const before = new Date().toISOString();
    expect(await act('status', { id: id!, status: 'contacted' })).toEqual({ status: 200, body: { ok: true } });
    const row = await get(id);
    expect(row).toMatchObject({ status: 'contacted' });
    expect(String(row!.status_at) >= before && row!.updated_at === row!.status_at).toBe(true);

    await act('status', { id: id!, status: 'contacted' });
    const recorded = (await events()).filter(({ action }) => action === 'status');
    expect(recorded, 'pressing the same status again changes nothing').toMatchObject([
      { actor: 'owner@example.com', application_id: id, detail: 'new > contacted' },
    ]);
  });

  test('a status that doesn’t exist is refused', async () => {
    const [id] = await add(site.db, {});
    expect((await act('status', { id: id!, status: 'member' })).status).toBe(422);
    expect(await get(id)).toMatchObject({ status: 'new' });
  });

  test('a note: saved as it was typed, and recorded once while someone keeps typing', async () => {
    const [id] = await add(site.db, { created_at: '2026-01-01T00:00:00.000Z' });
    for (const notes of ['Call', 'Called on Monday.\nWants chess.']) expect((await act('note', { id: id!, notes })).status).toBe(200);
    expect(await get(id)).toMatchObject({ notes: 'Called on Monday.\nWants chess.' });
    expect(String((await get(id))!.updated_at) > '2026-06').toBe(true);
    expect((await events()).filter(({ action }) => action === 'note')).toMatchObject([{ application_id: id, detail: null }]);
  });

  test('a page left open on another device can’t wipe out a newer note', async () => {
    const [id] = await add(site.db, { notes: 'Written on the phone.' });
    const { status, body } = await act('note', { id: id!, before: '', notes: 'Written on the laptop.' });
    expect(status).toBe(409);
    expect(body.message).toBe('This note was changed on another device. Copy what you wrote here, then reload the list.');
    expect(await get(id)).toMatchObject({ notes: 'Written on the phone.' });
    expect((await act('note', { id: id!, before: 'Written on the phone.', notes: 'And added to.' })).status).toBe(200);
  });

  test.each(['ABCDE1234F', 'pan: abcde1234f', 'Aadhaar 2345 6789 0123', '234567890123', '2345-6789-0123'])(
    'a note with what looks like an ID number (%s) is refused, because those never belong here',
    async (notes) => {
      const [id] = await add(site.db, { notes: 'Before.' });
      const { status, body } = await act('note', { id: id!, notes });
      expect(status).toBe(422);
      expect(body.message).toBe('This looks like an Aadhaar or PAN number. Those stay in the club’s own system, so the note isn’t saved.');
      expect(await get(id)).toMatchObject({ notes: 'Before.' });
    },
  );

  test('a phone number or an amount in a note is fine', async () => {
    const [id] = await add(site.db, {});
    for (const notes of ['Also +91 98765 43210', '919876543210', '₹1,00,000 in 2027']) expect((await act('note', { id: id!, notes })).status, notes).toBe(200);
  });

  test('corrections follow the rules of the form, and the record says which answers changed but not what they were', async () => {
    const [id] = await add(site.db, { full_name: 'Asha Exmaple', phone_e164: '+919876543210', email: 'asha@example.com', area: 'Sector 65' });
    expect(await act('correct', { id: id!, full_name: ' Asha  Example ', phone: '098765 43211', email: 'Asha@Example.com', area: 'Sector 65' })).toEqual({ status: 200, body: { ok: true } });
    expect(await get(id)).toMatchObject({ full_name: 'Asha Example', phone_e164: '+919876543211', email: 'asha@example.com' });
    expect((await events()).filter(({ action }) => action === 'correct')).toMatchObject([{ application_id: id, detail: 'full_name, phone' }]);

    const wrong = await act('correct', { id: id!, full_name: '', phone: '12345', email: 'asha@example.com', area: 'Sector 65' });
    expect(wrong).toEqual({
      status: 422,
      body: { errors: { full_name: 'Enter your full name.', phone: 'Enter a 10-digit Indian mobile number, or include the country code.' } },
    });
  });

  test('a corrected number moves every entry of that person, and never mixes two people up', async () => {
    const [first] = await add(site.db, { full_name: 'Asha Example', phone_e164: '+919876543210' });
    const [second] = await add(site.db, { full_name: 'Asha Example', phone_e164: '+919876543210', duplicate_of: first });
    await add(site.db, { full_name: 'Ben Example', phone_e164: '+919123456780' });
    const details = { id: first!, full_name: 'Asha Example', email: 'asha@example.com', area: 'Sector 65' };
    expect((await act('correct', { ...details, phone: '98765 43211' })).status).toBe(200);
    expect(await get(second)).toMatchObject({ phone_e164: '+919876543211' });

    expect(await act('correct', { ...details, phone: '91234 56780' })).toEqual({
      status: 422,
      body: { errors: { phone: 'Someone else on the list has this number.' } },
    });
    expect(names(await list())).toHaveLength(2);
  });

  test('someone who is gone by now is reported, not made up again', async () => {
    const id = crypto.randomUUID();
    const details = { full_name: 'Asha Example', phone: '98765 43210', email: 'asha@example.com', area: 'Sector 65' };
    const everyAction: Record<string, Record<string, string>> = { status: { status: 'new' }, note: { notes: 'x' }, review: {}, correct: details, erase: {} };
    for (const [action, body] of Object.entries(everyAction)) {
      expect(await act(action, { id, ...body }), action).toEqual({ status: 404, body: { message: 'This person is no longer on the list.' } });
    }
    expect(await events()).toEqual([]);
  });

  test('an action that doesn’t exist', async () => {
    expect((await send('/api/admin/promote')).status).toBe(404);
    expect((await send('/api/admin/constructor')).status).toBe(404);
  });
});

test('deleting a person removes every entry with their number, and leaves a line with nothing about them (T13)', async () => {
  const phone_e164 = '+919876543210';
  const [first] = await add(site.db, { full_name: 'Asha Example', phone_e164, email: 'asha@example.com', notes: 'Called.' });
  await add(site.db, { full_name: 'Asha E', phone_e164, duplicate_of: first }, { full_name: 'Asha', phone_e164, needs_review: 1, duplicate_of: first });
  const [other] = await add(site.db, { full_name: 'Ben Example' });

  expect((await act('erase', { id: first! })).status).toBe(200);
  const left = (await site.db.prepare('SELECT id FROM applications').all()).results;
  expect(left).toEqual([{ id: other }]);
  const recorded = await events();
  expect(recorded).toMatchObject([{ actor: 'owner@example.com', action: 'erase', application_id: first, detail: '3 entries' }]);
  expect(JSON.stringify(recorded)).not.toMatch(/Asha|98765|43210|Called/);
});

describe('the CSV (T12)', () => {
  const rowsOf = (csv: string) => csv.replace('\uFEFF', '').trimEnd().split('\r\n');

  test('has one row for each person in the current filter, in the order of the brief', async () => {
    await add(
      site.db,
      {
        full_name: 'Zoë Example', phone_e164: '+919876543210', email: 'zoe@example.com', area: 'Sector 65', games: '["Chess","Bridge"]',
        whatsapp_opt_in: 1, source: 'instagram', campaign: 'opening', notes: 'Said "₹650" is fine,\nwill call back', created_at: '2026-12-24T13:34:00.000Z', status: 'contacted',
      },
      { full_name: '=1+1', phone_e164: '+447700900123', email: 'x@example.com', area: 'Noida', created_at: '2026-12-23T13:34:00.000Z', status: 'contacted' },
      { full_name: 'New Person' },
    );
    const answer = await send('/api/admin/export', { status: 'contacted' });
    expect(answer.status).toBe(200);
    expect(answer.headers.get('content-type')).toBe('text/csv; charset=utf-8');
    expect(answer.headers.get('content-disposition')).toMatch(/^attachment; filename="meridian-nine-waitlist-\d{4}-\d{2}-\d{2}\.csv"$/);
    const csv = new TextDecoder('utf-8', { ignoreBOM: true }).decode(await answer.arrayBuffer());
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(rowsOf(csv)).toEqual([
      'Joined (IST),Status,Name,Phone,Email,Area,Games,WhatsApp updates,Source,Campaign,Notes',
      '2026-12-24 19:04,Contacted,Zoë Example,91 98765 43210,zoe@example.com,Sector 65,"Chess, Bridge",Yes,instagram,opening,"Said ""₹650"" is fine,\nwill call back"',
      "2026-12-23 19:04,Contacted,'=1+1,447 700900123,x@example.com,Noida,,No,,,",
    ]);
    expect((await events()).filter(({ action }) => action === 'export')).toMatchObject([{ actor: 'owner@example.com', detail: '2 people' }]);
  });

  test('has everyone in it, however long the list is', async () => {
    await add(site.db, ...Array.from({ length: 130 }, () => ({})));
    expect(rowsOf(await (await send('/api/admin/export')).text())).toHaveLength(131);
  });
});

test('every opening of the list is recorded, with who and when, and never what they searched for', async () => {
  await add(site.db, { full_name: 'Asha Example' });
  await site.fetch('/admin', { headers: { 'cf-access-jwt-assertion': token } });
  await list({ search: 'Asha' });
  const recorded = await events();
  expect(recorded).toMatchObject([
    { actor: 'owner@example.com', action: 'view', detail: '1 person' },
    { actor: 'owner@example.com', action: 'view', detail: '1 person' },
  ]);
  expect(JSON.stringify(recorded)).not.toContain('Asha');
  expect(site.outside.logs.join('\n')).not.toMatch(/Asha|owner@/);
});
