import type { Site } from '../lib/site-schema.ts';
import { howMany } from './record.ts';
import type { Settings } from './settings.ts';

/**
 * Tells the owner that there is something new, and nothing about who it is. Entries count as told only
 * once the email has gone, so if it fails, the next one covers them too.
 */
export async function tellOwner({ DB: db, OWNER_MAIL: mail, OWNER_NOTIFY_EMAIL: to }: Settings, { name, website }: Pick<Site, 'name' | 'website'>) {
  if (!db || !website) return;
  const fresh = await db
    .prepare('SELECT count(*) AS entries, sum(needs_review) AS review, max(rowid) AS last FROM applications WHERE owner_told = 0')
    .first<{ entries: number; review: number; last: number }>();
  if (!fresh?.entries) return;
  if (!mail || !to) {
    console.warn('Nobody is told about new entries, because OWNER_NOTIFY_EMAIL is not set. See docs/SETUP.md.');
    return;
  }

  const domain = new URL(website).hostname.replace(/^www\./, '');
  try {
    await mail.send({
      from: { name, email: `waitlist@${domain}` },
      to,
      subject: howMany(fresh.entries, 'new waitlist entry', 'new waitlist entries'),
      text: `Open the list: ${website}/admin\n${fresh.review ? `\nTo review: ${fresh.review}\n` : ''}`,
    });
  } catch (error) {
    const { code } = error as { code?: unknown };
    // eslint-disable-next-line preserve-caught-error -- this ends up in logs, and the full error could name the owner's address
    throw new Error(`The email to the owner was not sent (${typeof code === 'string' ? code : 'no reason given'}). The next one will cover the same entries.`);
  }
  // Not the ones that came in while the email was on its way.
  await db.prepare('UPDATE applications SET owner_told = 1 WHERE owner_told = 0 AND rowid <= ?').bind(fresh.last).run();
}

/** Deletes what has been kept for as long as the privacy notice says. The periods are in site.yaml. */
export async function cleanUp({ DB: db }: Settings, { keep }: Pick<Site, 'keep'>) {
  if (!db) return;
  const now = new Date();
  const daysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString();
  const monthsAgo = (months: number) => {
    const date = new Date(now);
    date.setUTCMonth(date.getUTCMonth() - months);
    return date.toISOString();
  };
  /** Everyone with one of these statuses for whom nothing has happened since a date. */
  const people = (statuses: string, happened: string, before: string) =>
    db
      .prepare(
        `DELETE FROM applications WHERE status IN (${statuses}) AND phone_e164 IN
           (SELECT phone_e164 FROM applications GROUP BY phone_e164 HAVING max(max(created_at, ${happened})) < ?)`,
      )
      .bind(before);

  const [unchecked, declined, others, record] = await db.batch([
    db.prepare('DELETE FROM applications WHERE needs_review = 1 AND created_at < ?').bind(daysAgo(keep.uncheckedDays)),
    people(`'declined', 'withdrawn'`, 'status_at', daysAgo(keep.declinedDays)),
    people(`'new', 'contacted'`, 'updated_at', monthsAgo(keep.othersMonths)),
    db.prepare('DELETE FROM admin_events WHERE at < ?').bind(monthsAgo(keep.recordMonths)),
    db.prepare('DELETE FROM tries WHERE at < ?').bind(now.getTime() - 10 * 60_000),
  ]);
  const rows = (result: { meta: { changes: number } } | undefined) => result?.meta.changes ?? 0;
  console.log(
    `Deleted for good: ${rows(unchecked)} unchecked, ${rows(declined)} declined or withdrawn, ${rows(others)} without contact, ${howMany(rows(record), 'line', 'lines')} of the record.`,
  );
}
