import type { D1Database } from '@cloudflare/workers-types';
import { checkEntry, type Entry, type Field } from '../lib/entry.ts';
import { isPerson } from './bot-check.ts';
import { mayEnter, mayTry } from './limits.ts';
import { networkCode } from './network.ts';

const LARGEST = 10 * 1024;

/** What happened to a sent form, as the status the answer gets. "form" is what was typed, to show it again. */
export type Outcome = { form: URLSearchParams } & (
  | { status: 201 | 403 | 413 | 415 | 429 | 500 }
  | { status: 422; errors: Field[] }
);

type Needs = {
  db: D1Database | undefined;
  botCheckSecret: string | undefined;
  /** The visitor's address. It is only used to stop floods, and is never kept. */
  ip: string;
  games: readonly string[];
};

/** Takes one sent form. The order of the checks is the one in section 8 of the brief. */
export async function receive(request: Request, { db, botCheckSecret, ip, games }: Needs): Promise<Outcome> {
  let form = new URLSearchParams();

  if (request.headers.get('origin') !== new URL(request.url).origin) return { status: 403, form };
  if (!request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')) return { status: 415, form };
  const body = await readUpTo(LARGEST, request);
  if (body === null) return { status: 413, form };
  form = new URLSearchParams(body);

  // Programs fill in every box they find. This one is out of sight, so a person never does.
  if (form.get('leave_empty')) return { status: 201, form };

  try {
    if (!db) throw new Error('there is no database');
    const now = Date.now();
    if (!(await mayTry(db, await networkCode(ip, botCheckSecret ?? ''), now))) return { status: 429, form };

    const { entry, errors } = checkEntry(form, games);
    if (!entry) return { status: 422, errors, form };
    if (!(await mayEnter(db, entry.phone_e164, now))) return { status: 429, form };

    const person = await isPerson(form.get('cf-turnstile-response') ?? '', botCheckSecret);
    const id = await save(db, entry, { now: new Date(now).toISOString(), needsReview: !person });
    console.log(`Entry ${id} saved${person ? '' : ', needs review'}.`);
    return { status: 201, form };
  } catch (error) {
    // The database's own words name tables and columns, never what was in them.
    console.error(`An entry was not saved: ${error instanceof Error ? error.message : 'unknown reason'}`);
    return { status: 500, form };
  }
}

/** Always a new row. Changing an older one would let a stranger change someone's details. */
async function save(db: D1Database, entry: Entry, { now, needsReview }: { now: string; needsReview: boolean }): Promise<string> {
  const row = {
    id: crypto.randomUUID(),
    created_at: now,
    ...entry,
    games: JSON.stringify(entry.games),
    age_confirmed: 1,
    contact_consent_at: now,
    whatsapp_opt_in: Number(entry.whatsapp_opt_in),
    needs_review: Number(needsReview),
  };
  const names = Object.keys(row);
  // Someone who is on the list already keeps their status and notes.
  await db
    .prepare(
      `INSERT INTO applications (${names.join(', ')}, duplicate_of, status, status_at, updated_at, notes)
       SELECT ${names.map(() => '?').join(', ')}, first.id,
         coalesce(first.status, 'new'), coalesce(first.status_at, ?), coalesce(first.updated_at, ?), coalesce(first.notes, '')
       FROM (SELECT 1) LEFT JOIN (SELECT * FROM applications WHERE phone_e164 = ? ORDER BY created_at, rowid LIMIT 1) AS first`,
    )
    .bind(...Object.values(row), now, now, entry.phone_e164)
    .run();
  return row.id;
}

/** The text that was sent, or null if it is too long, whatever length it claimed to have. */
async function readUpTo(most: number, request: Request): Promise<string | null> {
  const reader = request.body?.getReader();
  if (!reader) return '';
  const text = new TextDecoder();
  let words = '';
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return words + text.decode();
    length += value.byteLength;
    if (length > most) {
      await reader.cancel();
      return null;
    }
    words += text.decode(value, { stream: true });
  }
}
