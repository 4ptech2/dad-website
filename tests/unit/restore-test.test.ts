import { spawn } from 'node:child_process';
import { expect, test as base, vi } from 'vitest';
import { type Stand, standIn } from '../support/cloudflare.ts';

vi.setConfig({ testTimeout: 30_000 });

const test = base.extend<{ cloudflare: Stand }>({
  // eslint-disable-next-line no-empty-pattern -- Vitest reads which fixtures this one needs from here
  cloudflare: async ({}, use) => {
    const cloudflare = await standIn();
    await use(cloudflare);
    await cloudflare.stop();
  },
});

const run = ({ url }: Stand) =>
  new Promise<{ status: number | null; log: string }>((done) => {
    const child = spawn(process.execPath, ['scripts/restore-test.mjs'], {
      env: { ...process.env, CI: 'true', GITHUB_ACTIONS: 'true', CLOUDFLARE_ACCOUNT_ID: '0'.repeat(32), CLOUDFLARE_API_TOKEN: 'made up', CLOUDFLARE_API_BASE_URL: url, CLOUDFLARE_CF_FETCH_ENABLED: 'false' },
    });
    let log = '';
    for (const stream of [child.stdout, child.stderr]) stream.on('data', (text) => (log += text));
    child.on('close', (status) => done({ status, log }));
  });

test.concurrent('brings back a list that was deleted, and tidies up after itself (T26)', async ({ cloudflare }) => {
  const { status, log } = await run(cloudflare);
  expect(status, log).toBe(0);
  expect(log).toContain('All 13 made-up people are back');
  expect(cloudflare.databases.size).toBe(0);
  const steps = cloudflare.asked.filter((asked) => !asked.endsWith('/query'));
  expect(steps).toEqual(['GET ', 'POST ', 'GET /ID/time_travel/bookmark', 'POST /ID/time_travel/restore', 'DELETE /ID']);
});

test.concurrent('never touches the real list, and starts afresh if an earlier test was cut short', async ({ cloudflare }) => {
  for (const name of ['meridian-nine', 'meridian-nine-preview', 'meridian-nine-restore-test']) {
    await fetch(`${cloudflare.url}/accounts/x/d1/database`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name }) });
  }
  expect(await run(cloudflare)).toMatchObject({ status: 0 });
  expect([...cloudflare.databases.values()].map(({ name }) => name)).toEqual(['meridian-nine', 'meridian-nine-preview']);
});

test.concurrent('fails if they don’t come back, and still tidies up', async ({ cloudflare }) => {
  cloudflare.restores = false;
  const { status, log } = await run(cloudflare);
  expect(status).toBe(1);
  expect(log).toContain('::error title=The restore test failed::');
  expect(cloudflare.databases.size).toBe(0);
});
