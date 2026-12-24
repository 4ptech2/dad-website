import { createServer, type RequestListener, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, test } from 'vitest';
import { signInProblem } from '../../scripts/check-private.mjs';

let server: Server | undefined;
afterEach(() => new Promise((done) => (server ? server.close(done) : done(undefined))));

/** Starts a real server on this machine and returns its address. */
async function serve(answer: RequestListener): Promise<string> {
  server = createServer(answer);
  await new Promise<void>((ready) => server?.listen(0, '127.0.0.1', ready));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
}

const answering = (status: number, headers = {}): RequestListener => (_, response) => response.writeHead(status, headers).end('Hello');
const quick = { waitSeconds: 0.1, pauseSeconds: 0.02 };

const signInPage = 'https://made-up-team.cloudflareaccess.com/cdn-cgi/access/login/preview.example.com?kid=1';

test('an address that sends strangers to Cloudflare’s sign-in page is private', async () => {
  expect(await signInProblem(await serve(answering(302, { location: signInPage })), quick)).toBeNull();
});

describe('an address is not private when it', () => {
  test('shows its page to a stranger', async () => {
    let visits = 0;
    const address = await serve((_, response) => {
      visits++;
      response.end('Hello');
    });
    expect(await signInProblem(address, quick)).toBe('anyone can open it');
    expect(visits).toBe(1); // no point in asking again
  });

  test.each([
    ['redirects somewhere else', 302, { location: 'https://example.com/' }, 'it redirects to example.com, not to the sign-in page'],
    ['redirects to a page that only looks similar', 302, { location: 'https://cloudflareaccess.com.example.com/' }, 'it redirects to cloudflareaccess.com.example.com, not to the sign-in page'],
    ['redirects to another of its own pages', 307, { location: '/home' }, 'it redirects to 127.0.0.1, not to the sign-in page'],
    ['refuses without offering a sign-in', 403, {}, 'it answered with status 403, not the sign-in page'],
    ['is missing', 404, {}, 'it answered with status 404, not the sign-in page'],
  ])('%s', async (_, status, headers, problem) => {
    expect(await signInProblem(await serve(answering(status, headers)), quick)).toBe(problem);
  });

  test('can’t be reached', async () => {
    const address = await serve(answering(200));
    await new Promise((done) => server?.close(done));
    server = undefined;
    expect(await signInProblem(address, quick)).toBe('it could not be reached');
  });
});

test('a new address gets time to start working', async () => {
  let visits = 0;
  const address = await serve((request, response) => {
    visits++;
    answering(...((visits < 3 ? [404] : [302, { location: signInPage }]) as [number, object?]))(request, response);
  });
  expect(await signInProblem(address, { waitSeconds: 5, pauseSeconds: 0.02 })).toBeNull();
  expect(visits).toBe(3);
});
