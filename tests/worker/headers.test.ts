import { afterAll, beforeAll, expect, test } from 'vitest';
import { type Running, signIn, startWorker } from '../support/worker.ts';

const running: Record<string, Running> = {};
beforeAll(async () => {
  running.waitlist = await startWorker('worker-waitlist');
  running.paused = await startWorker('worker-paused');
});
afterAll(() => Promise.all(Object.values(running).map((site) => site.stop())));

const form = { origin: 'https://club.test', 'content-type': 'application/x-www-form-urlencoded' };
type Request = [what: string, path: string, init?: { method: string; headers: Record<string, string>; body?: string }];
const requests: Request[] = [
  ['a page', '/'],
  ['a file', '/fonts/anek-m9.woff2'],
  ['a page that doesn’t exist', '/no-such-page'],
  ['a page of the live part that doesn’t exist', '/api/nothing'],
  ['an address with a slash too many', '/admin/'],
  ['the form’s own address', '/api/waitlist'],
  ['a form with slips', '/api/waitlist', { method: 'POST', headers: { ...form, accept: 'text/html' }, body: 'full_name=' }],
  ['a form sent by another site', '/api/waitlist', { method: 'POST', headers: { ...form, origin: 'https://evil.example' }, body: '' }],
  ['the admin, without a sign-in', '/admin'],
];

test.each(['waitlist', 'paused'])('everything a %s site answers has the security headers, once', async (mode) => {
  const signedIn: Request = ['the admin', '/admin', { method: 'GET', headers: { 'cf-access-jwt-assertion': await signIn() } }];
  for (const [what, path, init] of [...requests, signedIn]) {
    const { headers } = await running[mode]!.fetch(path, init);
    expect(headers.get('strict-transport-security'), what).toBe('max-age=31536000');
    expect(headers.get('x-content-type-options'), what).toBe('nosniff');
    expect(headers.get('referrer-policy'), what).toBe('strict-origin-when-cross-origin');
    expect(headers.get('permissions-policy'), what).toBe('camera=(), microphone=(), geolocation=(), payment=()');
    expect(headers.get('content-security-policy'), what).toMatch(/^default-src 'none'; [^,]*frame-ancestors 'none'$/);
  }
});
