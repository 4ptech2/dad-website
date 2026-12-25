import type { D1Database } from '@cloudflare/workers-types';

// Loose on purpose: Indian mobile networks put many people behind one address (section 8 of the brief).
const TRIES = 20;
const MINUTES = 10;
const ENTRIES_A_DAY = 3;

/** Counts a try from this network, unless it already had 20 in the last ten minutes. */
export async function mayTry(db: D1Database, network: string, now: number): Promise<boolean> {
  const results = await db.batch([
    db.prepare('DELETE FROM tries WHERE at <= ?').bind(now - MINUTES * 60_000),
    db
      .prepare('INSERT INTO tries (network, at) SELECT ?1, ?2 WHERE (SELECT count(*) FROM tries WHERE network = ?1) < ?3')
      .bind(network, now, TRIES),
  ]);
  return results[1]?.meta.changes === 1;
}

/** Whether one more entry for this number is still allowed today. */
export async function mayEnter(db: D1Database, phone: string, now: number): Promise<boolean> {
  const today = await db
    .prepare('SELECT count(*) AS entries FROM applications WHERE phone_e164 = ? AND created_at > ?')
    .bind(phone, new Date(now - 86_400_000).toISOString())
    .first<{ entries: number }>();
  return (today?.entries ?? 0) < ENTRIES_A_DAY;
}
