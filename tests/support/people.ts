import type { Running } from './worker.ts';

export type MadeUpEntry = {
  id?: string;
  full_name?: string;
  phone_e164?: string;
  email?: string;
  area?: string;
  created_at?: string;
  status?: string;
  status_at?: string;
  updated_at?: string;
  needs_review?: 0 | 1;
  games?: string;
  notes?: string;
  whatsapp_opt_in?: 0 | 1;
  source?: string | null;
  medium?: string | null;
  campaign?: string | null;
  duplicate_of?: string | null;
  owner_told?: 0 | 1;
};

let made = 0;

/** Puts made-up entries straight into the database. The numbers are from a range kept for films and tests. */
export async function add(db: Running['db'], ...entries: MadeUpEntry[]): Promise<string[]> {
  const rows = entries.map((entry) => {
    made += 1;
    const created_at = entry.created_at ?? new Date(Date.UTC(2026, 11, 1) + made * 60_000).toISOString();
    return {
      id: crypto.randomUUID() as string,
      created_at,
      updated_at: created_at,
      status_at: created_at,
      full_name: `Person ${made}`,
      phone_e164: `+4477009${String(made).padStart(5, '0')}`,
      email: `person${made}@example.com`,
      area: 'Sector 65',
      age_confirmed: 1,
      contact_consent_at: created_at,
      notice_version: '1',
      ...entry,
    };
  });
  await db.batch(
    rows.map((row) =>
      db.prepare(`INSERT INTO applications (${Object.keys(row).join(', ')}) VALUES (${Object.keys(row).map(() => '?').join(', ')})`).bind(...Object.values(row)),
    ),
  );
  return rows.map(({ id }) => id);
}

/** Empties every table, so that tests don't see each other's people. */
export const clear = (db: Running['db']) =>
  db.batch(['applications', 'admin_events', 'tries'].map((table) => db.prepare(`DELETE FROM ${table}`)));
