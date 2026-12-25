import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { add } from '../support/people.ts';
import { madeUp, type Running, signIn, startWorker } from '../support/worker.ts';

const running: Record<string, Running> = {};
beforeAll(async () => {
  running.waitlist = await startWorker('worker-waitlist');
  running.paused = await startWorker('worker-paused');
  for (const { db } of Object.values(running)) await add(db, { full_name: 'Asha Example' });
});
afterAll(() => Promise.all(Object.values(running).map((site) => site.stop())));

const actions = ['status', 'note', 'review', 'correct', 'export', 'erase'];
const addresses: [string, string][] = [
  ['GET', '/admin'],
  ['POST', '/admin'],
  ...actions.flatMap((action): [string, string][] => [['POST', `/api/admin/${action}`], ['GET', `/api/admin/${action}`]]),
  ['GET', '/api/admin/anything'],
  // Other ways to write the same addresses.
  ['GET', '/admin/'],
  ['GET', '/Admin'],
  ['GET', '/%61dmin'],
  ['GET', '//admin'],
  ['GET', '/admin/index.html'],
  ['GET', '/admin.html'],
  ['GET', '/api/../admin'],
  ['POST', '/api/admin/export/'],
  ['POST', '/api//admin/export'],
];
const ask = (site: Running, method: string, address: string, headers: Record<string, string> = {}) =>
  site.fetch(address, { method, headers: { origin: 'https://club.test', ...(method === 'POST' && { 'content-type': 'application/x-www-form-urlencoded' }), ...headers } });

describe.each(['waitlist', 'paused'])('without a sign-in, nobody sees the list or changes it, in %s mode (T10)', (mode) => {
  test.each(addresses)('%s %s', async (method, address) => {
    const site = running[mode]!;
    for (const host of ['https://club.test', 'https://meridian-nine.made-up.workers.dev', 'https://www.club.test']) {
      let answer = await ask(site, method, host + address, { origin: host });
      // Some spellings are sent on to the usual one, which then has to refuse.
      const elsewhere = answer.headers.get('location');
      if (elsewhere) answer = await ask(site, method, new URL(elsewhere, host + address).href, { origin: host });
      expect([403, 404], `${host}${address}: ${answer.status}`).toContain(answer.status);
      expect(await answer.text()).not.toContain('Asha');
    }
    expect((await site.db.prepare('SELECT count(*) AS n FROM applications').first<{ n: number }>())?.n).toBe(1);
  });
});

test('the addresses that exist answer 403, so the check itself is what stops people', async () => {
  for (const [method, address] of [['GET', '/admin'], ['POST', '/admin'], ...actions.map((action) => ['POST', `/api/admin/${action}`])]) {
    expect((await ask(running.waitlist!, method!, address!)).status, address).toBe(403);
  }
});

describe('a sign-in that isn’t right is refused', () => {
  test.each([
    ['for another site', () => signIn({ audience: 'someone-elses-audience' })],
    ['from another company’s sign-in page', () => signIn({ issuer: 'https://other.cloudflareaccess.com' })],
    ['that has run out', () => signIn({ expires: '-1m' })],
    ['signed with someone else’s key', () => signIn({ stranger: true })],
    ['without an email address, like the ones programs use', () => signIn({ email: null })],
    ['that isn’t signed at all', () => `${btoa('{"alg":"none"}')}.${btoa(`{"email":"owner@example.com","aud":["${madeUp.ACCESS_AUD}"],"iss":"https://${madeUp.ACCESS_TEAM_DOMAIN}","exp":9999999999}`)}.`],
    ['that makes no sense', () => 'x.y.z'],
  ])('%s', async (_, token) => {
    expect((await ask(running.waitlist!, 'GET', '/admin', { 'cf-access-jwt-assertion': (await token()).replaceAll('=', '') })).status).toBe(403);
  });

  test('also when the site hasn’t been told whose sign-ins to trust', async () => {
    for (const missing of ['ACCESS_AUD', 'ACCESS_TEAM_DOMAIN']) {
      const site = await startWorker('worker-waitlist', { settings: { [missing]: null } });
      expect((await ask(site, 'GET', '/admin', { 'cf-access-jwt-assertion': await signIn() })).status, missing).toBe(403);
      await site.stop();
    }
  });
});

describe('with a sign-in', () => {
  test.each(['waitlist', 'paused'])('the list opens in %s mode, and is never kept or listed anywhere', async (mode) => {
    const answer = await ask(running[mode]!, 'GET', '/admin', { 'cf-access-jwt-assertion': await signIn() });
    expect(answer.status).toBe(200);
    expect(answer.headers.get('cache-control')).toBe('no-store');
    expect(answer.headers.get('x-robots-tag')).toBe('noindex');
    expect(await answer.text()).toContain('Asha Example');
  });

  test.each(['https://evil.example', 'null', undefined])('another site can’t make the owner’s browser change anything (from %s)', async (origin) => {
    const headers = { 'content-type': 'application/x-www-form-urlencoded', 'cf-access-jwt-assertion': await signIn(), ...(origin && { origin }) };
    for (const address of ['/admin', ...actions.map((action) => `/api/admin/${action}`)]) {
      expect((await running.waitlist!.fetch(address, { method: 'POST', headers, body: '' })).status, address).toBe(403);
    }
  });
});
