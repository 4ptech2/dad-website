import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { add, clear } from '../support/people.ts';
import { type Running, startWorker } from '../support/worker.ts';

let site: Running;
beforeAll(async () => {
  site = await startWorker('worker-waitlist');
});
afterAll(() => site.stop());
beforeEach(async () => {
  await clear(site.db);
  Object.assign(site.outside, { emailWorks: true, emails: [], logs: [], strangers: [] });
});

const hourly = '0 * * * *';
const nightly = '30 21 * * *'; // 3 in the morning in India
const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
const names = async () => (await site.db.prepare('SELECT full_name FROM applications ORDER BY full_name').all<{ full_name: string }>()).results.map(({ full_name }) => full_name);
const count = async (table: string) => (await site.db.prepare(`SELECT count(*) AS n FROM ${table}`).first<{ n: number }>())!.n;

describe('the hourly email to the owner', () => {
  test('says how many are new and how many to review, and nothing about anyone (T14)', async () => {
    await add(site.db, { full_name: 'Asha Example', phone_e164: '+919876543210', email: 'asha@example.com', needs_review: 1 }, {}, {});
    await site.runJob(hourly);
    expect(site.outside.emails).toEqual([
      {
        from: { name: 'Meridian Nine Mindsports', email: 'waitlist@club.test' },
        to: 'owner@example.com',
        subject: '3 new waitlist entries',
        text: 'Open the list: https://club.test/admin\n\nTo review: 1\n',
      },
    ]);
    const written = JSON.stringify(site.outside.emails) + site.outside.logs.join('\n');
    expect(written).not.toMatch(/Asha|98765|43210|asha@/);
    expect(site.outside.logs.join('\n'), 'nor the owner’s own address').not.toContain('owner@');
  });

  test('comes once for each entry, and not at all when nothing is new', async () => {
    await add(site.db, {});
    await site.runJob(hourly);
    await site.runJob(hourly);
    expect(site.outside.emails.map(({ subject, text }) => [subject, text])).toEqual([['1 new waitlist entry', 'Open the list: https://club.test/admin\n']]);

    await add(site.db, {}, {});
    await site.runJob(hourly);
    expect(site.outside.emails.at(-1)?.subject).toBe('2 new waitlist entries');
  });

  test('if it fails, the entries are as they were, and the next one covers them too (T9)', async () => {
    const [id] = await add(site.db, { full_name: 'Asha Example' }, {});
    const before = await site.db.prepare('SELECT * FROM applications WHERE id = ?').bind(id).first();
    site.outside.emailWorks = false;
    expect((await site.runJob(hourly)).outcome, 'Cloudflare can see that it failed').toBe('exception');
    expect(site.outside.emails).toEqual([]);
    expect(await site.db.prepare('SELECT * FROM applications WHERE id = ?').bind(id).first()).toEqual(before);
    expect(site.outside.logs).toEqual(['The email to the owner was not sent (no reason given). The next one will cover the same entries.']);

    site.outside.emailWorks = true;
    await add(site.db, {});
    await site.runJob(hourly);
    expect(site.outside.emails.map(({ subject }) => subject)).toEqual(['3 new waitlist entries']);
  });

  test('without an address to send to, entries stay marked as untold', async () => {
    const quiet = await startWorker('worker-waitlist', { settings: { OWNER_NOTIFY_EMAIL: null } });
    await add(quiet.db, {});
    await quiet.runJob(hourly);
    expect(await quiet.db.prepare('SELECT owner_told FROM applications').first()).toEqual({ owner_told: 0 });
    expect(quiet.outside.logs.join('\n')).toContain('OWNER_NOTIFY_EMAIL');
    await quiet.stop();
  });
});

describe('the nightly clean-up follows the privacy notice', () => {
  test('entries that couldn’t be checked go after 30 days', async () => {
    await add(
      site.db,
      { full_name: 'Checked, old', created_at: ago(31) },
      { full_name: 'Unchecked, 29 days', needs_review: 1, created_at: ago(29) },
      { full_name: 'Unchecked, 31 days', needs_review: 1, created_at: ago(31) },
      { full_name: 'Same person, checked', phone_e164: '+919876543210', created_at: ago(5) },
      { full_name: 'Same person, unchecked', phone_e164: '+919876543210', needs_review: 1, created_at: ago(40) },
    );
    await site.runJob(nightly);
    expect(await names()).toEqual(['Checked, old', 'Same person, checked', 'Unchecked, 29 days']);
  });

  test('declined and withdrawn people go 90 days after that, unless they have come back', async () => {
    const joined = ago(200);
    await add(
      site.db,
      ...(['declined', 'withdrawn'] as const).flatMap((status) => [
        { full_name: `${status}, 89 days`, status, status_at: ago(89), created_at: joined },
        { full_name: `${status}, 91 days`, status, status_at: ago(91), created_at: joined },
      ]),
      { full_name: 'withdrawn, came back', phone_e164: '+919876543210', status: 'withdrawn', status_at: ago(150), created_at: joined },
      { full_name: 'withdrawn, came back', phone_e164: '+919876543210', status: 'withdrawn', status_at: ago(150), created_at: ago(2) },
    );
    await site.runJob(nightly);
    expect(await names()).toEqual(['declined, 89 days', 'withdrawn, 89 days', 'withdrawn, came back', 'withdrawn, came back']);
  });

  test('everyone else goes 12 months after the last contact. Approved people stay', async () => {
    await add(
      site.db,
      { full_name: 'New, 360 days', created_at: ago(360) },
      { full_name: 'New, 370 days', created_at: ago(370) },
      { full_name: 'Contacted, a note 100 days ago', status: 'contacted', created_at: ago(500), updated_at: ago(100) },
      { full_name: 'Contacted, a note 400 days ago', status: 'contacted', created_at: ago(500), updated_at: ago(400) },
      { full_name: 'Joined again', phone_e164: '+919876543210', created_at: ago(500) },
      { full_name: 'Joined again', phone_e164: '+919876543210', created_at: ago(10) },
      { full_name: 'Approved', status: 'approved', created_at: ago(900) },
    );
    await site.runJob(nightly);
    expect(await names()).toEqual(['Approved', 'Contacted, a note 100 days ago', 'Joined again', 'Joined again', 'New, 360 days']);
  });

  test('the record of who opened the list goes after 24 months, and tries at the form after ten minutes', async () => {
    await site.db.batch([
      ...[720, 740].map((days) => site.db.prepare(`INSERT INTO admin_events (at, actor, action) VALUES (?, 'owner@example.com', 'view')`).bind(ago(days))),
      ...[9, 11].map((minutes) => site.db.prepare(`INSERT INTO tries (network, at) VALUES ('a code', ?)`).bind(Date.now() - minutes * 60_000)),
    ]);
    await site.runJob(nightly);
    expect([await count('admin_events'), await count('tries')]).toEqual([1, 1]);
  });

  test('it writes down only how many rows went', async () => {
    await add(site.db, { full_name: 'Asha Example', created_at: ago(400) }, { full_name: 'Ben Example', needs_review: 1, created_at: ago(40) });
    await site.runJob(nightly);
    expect(site.outside.logs).toEqual(['Deleted for good: 1 unchecked, 0 declined or withdrawn, 1 without contact, 0 lines of the record.']);
  });
});

test('while the site is paused, both jobs carry on', async () => {
  const paused = await startWorker('worker-paused');
  await add(paused.db, { created_at: ago(400) }, {});
  await paused.runJob(hourly);
  await paused.runJob(nightly);
  expect(paused.outside.emails).toHaveLength(1);
  expect((await paused.db.prepare('SELECT * FROM applications').all()).results).toHaveLength(1);
  await paused.stop();
});
