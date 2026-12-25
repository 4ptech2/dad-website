import { spawn } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, test as base, vi } from 'vitest';
import { type Stand, standIn } from '../support/cloudflare.ts';
import { readyForWaitlist, settings } from '../support/settings.ts';

// Each test runs Cloudflare's tool several times.
vi.setConfig({ testTimeout: 30_000 });

const script = fileURLToPath(new URL('../../scripts/database.mjs', import.meta.url));

/** Each test gets a project folder and a Cloudflare of its own, so that they can run side by side. */
const test = base.extend<{ project: ReturnType<typeof projectIn> }>({
  // eslint-disable-next-line no-empty-pattern -- Vitest reads which fixtures this one needs from here
  project: async ({}, use) => {
    const cloudflare = await standIn();
    const folder = mkdtempSync(join(tmpdir(), 'm9-'));
    mkdirSync(join(folder, 'src/content'), { recursive: true });
    cpSync('migrations', join(folder, 'migrations'), { recursive: true });
    await use(projectIn(folder, cloudflare));
    await cloudflare.stop();
    rmSync(folder, { recursive: true });
  },
});

function projectIn(folder: string, cloudflare: Stand) {
  return {
    cloudflare,
    count: (name: string) => cloudflare.named(name)!.prepare('SELECT count(*) AS n FROM applications').get()!.n,
    addMigration: (sql: string) => writeFileSync(join(folder, 'migrations/0002_made_up.sql'), sql),

    /** Runs the real script and Cloudflare's real tool, the way the workflow does. */
    run(kind: 'public' | 'preview', site: Record<string, unknown> = readyForWaitlist) {
      writeFileSync(join(folder, 'src/content/site.yaml'), settings(site));
      writeFileSync(join(folder, 'env'), '');
      return new Promise<{ status: number | null; log: string; id: string | undefined }>((done) => {
        const child = spawn(process.execPath, [script, kind], {
          cwd: folder,
          env: {
            ...process.env,
            CI: 'true',
            GITHUB_ACTIONS: 'true',
            GITHUB_ENV: join(folder, 'env'),
            CLOUDFLARE_ACCOUNT_ID: '0'.repeat(32),
            CLOUDFLARE_API_TOKEN: 'a made-up token',
            CLOUDFLARE_API_BASE_URL: cloudflare.url,
            CLOUDFLARE_CF_FETCH_ENABLED: 'false',
          },
        });
        let log = '';
        for (const stream of [child.stdout, child.stderr]) stream.on('data', (text) => (log += text));
        child.on('close', (status) => done({ status, log, id: readFileSync(join(folder, 'env'), 'utf8').match(/^DATABASE_ID=(.*)$/m)?.[1] }));
      });
    },
  };
}

const join1 = `INSERT INTO applications (id, created_at, updated_at, status_at, full_name, phone_e164, email, area, age_confirmed, contact_consent_at, notice_version)
  VALUES ('1', '', '', '', 'Asha Example', '+447700900001', 'asha@example.com', 'Sector 65', 1, '', '1')`;

describe.concurrent('getting the database ready', () => {
  test('makes it the first time, close to India, and passes its ID on', async ({ project: { cloudflare, count, run } }) => {
    const { status, id } = await run('public');
    expect(status).toBe(0);
    expect([...cloudflare.databases]).toMatchObject([[id, { name: 'meridian-nine', hint: 'apac' }]]);
    expect(count('meridian-nine'), 'nobody is made up in the real one').toBe(0);
  });

  test('uses the same one after that, and leaves what is in it alone', async ({ project: { cloudflare, count, run } }) => {
    const first = await run('public');
    cloudflare.named('meridian-nine')!.exec(join1);
    const second = await run('public');
    expect(second).toMatchObject({ status: 0, id: first.id });
    expect(count('meridian-nine')).toBe(1);
  });

  test('is not confused by a longer name', async ({ project: { cloudflare, run } }) => {
    const preview = await run('preview');
    const real = await run('public');
    expect(cloudflare.databases.size).toBe(2);
    expect(real.id).not.toBe(preview.id);
  });

  test('notes a point to go back to before it changes anything', async ({ project: { addMigration, cloudflare, run } }) => {
    await run('public');
    cloudflare.named('meridian-nine')!.exec(join1);
    addMigration('ALTER TABLE applications ADD COLUMN made_up TEXT;');
    const { status, log, id } = await run('public');
    expect(status).toBe(0);
    const list = (columns: string) => cloudflare.named('meridian-nine')!.prepare(`SELECT ${columns} FROM applications`).all();
    expect(list('full_name, made_up')).toEqual([{ full_name: 'Asha Example', made_up: null }]);

    const [, bookmark] = log.match(/To go back to before this change, use the bookmark (\S+)\. /)!;
    await fetch(`${cloudflare.url}/accounts/x/d1/database/${id}/time_travel/restore?bookmark=${bookmark}`, { method: 'POST' });
    expect(list('full_name')).toEqual([{ full_name: 'Asha Example' }]);
    expect(() => list('made_up')).toThrow('no such column');
  });
});

test('previews get a database of their own, with made-up people, who are not added twice', async ({ project: { cloudflare, count, run } }) => {
  await run('preview');
  const people = Number(count('meridian-nine-preview'));
  expect(people).toBeGreaterThanOrEqual(10);
  await run('preview');
  expect(count('meridian-nine-preview')).toBe(people);

  const rows = cloudflare.named('meridian-nine-preview')!.prepare('SELECT * FROM applications').all();
  for (const { full_name, email, phone_e164 } of rows) {
    expect(full_name).toMatch(/ Example$/);
    expect(email).toMatch(/@example\.com$/);
    expect(phone_e164, 'a number kept for films, so a slip rings nobody').toMatch(/^\+447700900\d{3}$/);
  }
  expect(new Set(rows.map(({ status }) => status)).size, 'every status').toBe(5);
  expect(rows.some(({ needs_review }) => needs_review), 'someone to review').toBe(true);
  expect(new Set(rows.map(({ phone_e164 }) => phone_e164)).size, 'someone who joined twice').toBeLessThan(people);
});

describe.concurrent('when it can’t be made ready', () => {
  test('nothing is published while the form depends on it', async ({ project: { cloudflare, run } }) => {
    cloudflare.allowed = false;
    const { status, log, id } = await run('public');
    expect([status, id]).toEqual([1, undefined]);
    expect(log).toContain('::error title=The database is not ready::');
    expect(log).toContain('The Cloudflare token may not use databases.');
    expect(log).toContain('docs/SETUP.md');
  });

  test.for([
    ['public', 'locked'],
    ['public', 'paused'],
    ['preview', 'waitlist'],
  ] as const)('the %s site in “%s” goes on without it, and says so', async ([kind, mode], { project: { cloudflare, run } }) => {
    cloudflare.up = false;
    const { status, log, id } = await run(kind, { ...readyForWaitlist, mode });
    expect([status, id]).toEqual([0, 'none']);
    expect(log).toContain('::warning title=The database is not ready::');
    expect(log).toContain('Something went wrong on our side');
  });

  test('a change with a mistake in it leaves the database as it was, and is named', async ({ project: { addMigration, cloudflare, run } }) => {
    const { id } = await run('public');
    addMigration('ALTER TABLE applications ADD COLUMN made_up TEXT; ALTER TABLE not_there ADD COLUMN x TEXT;');
    const waitlist = await run('public');
    expect(waitlist.status).toBe(1);
    expect(waitlist.log).toContain('no such table: not_there');
    expect(cloudflare.named('meridian-nine')!.prepare('SELECT name FROM pragma_table_info(?)').all('applications')).not.toContainEqual({ name: 'made_up' });

    const paused = await run('public', { mode: 'paused' });
    expect(paused, 'a pause keeps the list within reach').toMatchObject({ status: 0, id });
  });
});
