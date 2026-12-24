import type { D1Database } from '@cloudflare/workers-types';
import { dayAfter, startOfDay } from '../lib/ist.ts';
import { type Status, statuses } from '../lib/statuses.ts';

// Entries with the same number belong to one person, who is one row in the list. The row shows the first
// entry that passed the bot check, so that a program can't put its own words in front of someone's real ones.

export type Entry = {
  id: string;
  created_at: string;
  status: Status;
  notes: string;
  full_name: string;
  phone_e164: string;
  email: string;
  area: string;
  games: string;
  whatsapp_opt_in: number;
  contact_consent_at: string;
  notice_version: string;
  source: string | null;
  medium: string | null;
  campaign: string | null;
  needs_review: number;
};

export type Person = Entry & { entries: number; joined: string; latest: string };

export type Filter = {
  search: string;
  status: Status | '';
  area: string;
  from: string;
  to: string;
  /** Only the people whose every entry still needs a look. They are never in the list itself. */
  review: boolean;
  /** Only the person with this entry, for showing one row again after a change. */
  person: string;
};

const PART = 50;

const people = `
  WITH people AS (
    SELECT *,
      count(*) OVER same AS entries,
      min(created_at) OVER same AS joined,
      max(created_at) OVER same AS latest,
      row_number() OVER (PARTITION BY phone_e164 ORDER BY needs_review, created_at, rowid) AS place
    FROM applications
    WINDOW same AS (PARTITION BY phone_e164)
  )`;

export function readFilter(form: URLSearchParams): Filter {
  const get = (name: string) => (form.get(name) ?? '').trim();
  const day = (name: string) => (startOfDay(get(name)) ? get(name) : '');
  return {
    search: get('search'),
    status: statuses.find((status) => status === get('status')) ?? '',
    area: get('area'),
    from: day('from'),
    to: day('to'),
    review: get('review') === 'yes',
    person: get('person'),
  };
}

export const isFiltered = ({ search, status, area, from, to }: Filter) => Boolean(search || status || area || from || to);

/** The part of a query that picks the people. Whatever was typed is only ever passed as a value. */
function where(filter: Filter): { sql: string; values: (string | number)[] } {
  const rules = ['place = 1', 'needs_review = ?'];
  const values: (string | number)[] = [Number(filter.review)];
  const rule = (sql: string, ...more: string[]) => {
    rules.push(sql);
    values.push(...more);
  };

  if (filter.search) {
    const digits = phoneDigits(filter.search);
    rule(
      `EXISTS (SELECT 1 FROM applications AS entry WHERE entry.phone_e164 = people.phone_e164
        AND (${holds('entry.full_name')} OR ${holds('entry.email')}${digits ? ` OR ${holds('entry.phone_e164')}` : ''}))`,
      filter.search,
      filter.search,
      ...(digits ? [digits] : []),
    );
  }
  if (filter.status) rule('status = ?', filter.status);
  if (filter.area) rule(holds('area'), filter.area);
  if (filter.from) rule('joined >= ?', startOfDay(filter.from)!);
  if (filter.to) rule('joined < ?', dayAfter(filter.to)!);
  if (filter.person) rule('id = ?', filter.person);
  return { sql: rules.join(' AND '), values };
}

/** Capitals make no difference. LIKE would do the same, but Cloudflare's databases allow it only 50 bytes. */
const holds = (column: string) => `instr(lower(${column}), lower(?)) > 0`;

/** The digits to look for when a search is a number, or nothing. "098765" and "0091 98765" both find +91 98765. */
function phoneDigits(search: string): string {
  return /^[\d\s()+.-]+$/.test(search) ? search.replace(/\D/g, '').replace(/^0+/, '') : '';
}

/**
 * One part of the list, newest first. "after" says where the last part ended: counting rows instead would
 * skip people whenever someone above them stops matching the filter.
 */
export async function findPeople(
  db: D1Database,
  filter: Filter,
  { after = '', most = PART }: { after?: string; most?: number } = {},
): Promise<{ people: Person[]; more: string }> {
  const { sql, values } = where(filter);
  const [latest, id] = after.split(' ');
  const { results } = await db
    .prepare(`${people} SELECT * FROM people WHERE ${sql} ${id ? 'AND (latest, id) < (?, ?)' : ''} ORDER BY latest DESC, id DESC LIMIT ?`)
    .bind(...values, ...(id ? [latest, id] : []), most + 1)
    .all<Person>();
  const found = results.slice(0, most);
  const last = found.at(-1);
  return { people: found, more: results.length > most && last ? `${last.latest} ${last.id}` : '' };
}

export async function countPeople(db: D1Database, filter: Filter): Promise<number> {
  const { sql, values } = where(filter);
  const row = await db.prepare(`${people} SELECT count(*) AS n FROM people WHERE ${sql}`).bind(...values).first<{ n: number }>();
  return row?.n ?? 0;
}

/** What people with several entries wrote in the ones that aren't shown first, by the ID of the one that is. */
export async function otherEntries(db: D1Database, shown: Person[]): Promise<Map<string, Entry[]>> {
  const several = shown.filter(({ entries }) => entries > 1);
  if (several.length === 0) return new Map();
  const { results } = await db
    .prepare(`SELECT * FROM applications WHERE phone_e164 IN (${several.map(() => '?').join(', ')}) ORDER BY created_at DESC, rowid DESC`)
    .bind(...several.map(({ phone_e164 }) => phone_e164))
    .all<Entry>();
  return new Map(several.map(({ id, phone_e164 }) => [id, results.filter((entry) => entry.phone_e164 === phone_e164 && entry.id !== id)]));
}
