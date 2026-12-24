import type { D1Database } from '@cloudflare/workers-types';
import file from '../content/form.yaml?raw';
import { toCsv } from '../lib/csv.ts';
import { checks, type Field, tidy } from '../lib/entry.ts';
import { holdsIdNumber } from '../lib/id-numbers.ts';
import { istForSpreadsheet } from '../lib/ist.ts';
import { csvPhone, toE164 } from '../lib/phone.ts';
import { valueOf, words } from '../lib/prepare.ts';
import { readForm } from '../lib/read-words.ts';
import { statuses, statusName } from '../lib/statuses.ts';
import { type Entry, findPeople, readFilter } from './people.ts';
import { type Action, howMany, recordLine } from './record.ts';

type Needs = { db: D1Database; actor: string; form: URLSearchParams };

const done = () => Response.json({ ok: true });
const refuse = (status: number, body: { message: string } | { errors: Partial<Record<Field, string>> }) => Response.json(body, { status });
const gone = () => refuse(404, { message: 'This person is no longer on the list.' });

/**
 * What the buttons in the admin list do. Each one gets the ID of an entry, and what it changes applies
 * to every entry of that person.
 */
export const actions: Record<Exclude<Action, 'view'>, (needs: Needs) => Promise<Response>> = {
  async status({ db, actor, form }) {
    const status = statuses.find((each) => each === form.get('status'));
    if (!status) return refuse(422, { message: 'Choose one of the statuses.' });
    const entry = await find(db, form);
    if (!entry) return gone();
    if (entry.status === status) return done();

    await db.batch([
      db.prepare('UPDATE applications SET status = ?1, status_at = ?2, updated_at = ?2 WHERE phone_e164 = ?3').bind(status, now(), entry.phone_e164),
      recordLine(db, { actor, action: 'status', person: entry.id, detail: `${entry.status} > ${status}` }),
    ]);
    return done();
  },

  async note({ db, actor, form }) {
    const text = (name: string) => form.get(name)?.replaceAll('\r\n', '\n');
    const notes = text('notes') ?? '';
    if (notes.length > 4000) return refuse(422, { message: 'This note is too long. Keep it under 4,000 characters.' });
    if (holdsIdNumber(notes)) {
      return refuse(422, { message: 'This looks like an Aadhaar or PAN number. Those stay in the club’s own system, so the note isn’t saved.' });
    }
    const entry = await find(db, form);
    if (!entry) return gone();
    // The page says which note it started from, so that an old page left open can't wipe out a newer note.
    if ((text('before') ?? entry.notes) !== entry.notes) {
      return refuse(409, { message: 'This note was changed on another device. Copy what you wrote here, then reload the list.' });
    }

    const save = db.prepare('UPDATE applications SET notes = ?, updated_at = ? WHERE phone_e164 = ?').bind(notes, now(), entry.phone_e164);
    // Notes save themselves every time someone pauses. One line in the record is enough for that.
    const last = await db
      .prepare('SELECT at, actor, action, application_id FROM admin_events ORDER BY id DESC LIMIT 1')
      .first<{ at: string; actor: string; action: string; application_id: string | null }>();
    const stillWriting =
      last?.action === 'note' && last.actor === actor && last.application_id === entry.id && Date.now() - Date.parse(last.at) < 10 * 60_000;
    await db.batch(stillWriting ? [save] : [save, recordLine(db, { actor, action: 'note', person: entry.id })]);
    return done();
  },

  /** "This is a real person": moves someone into the list. */
  async review({ db, actor, form }) {
    const entry = await find(db, form);
    if (!entry) return gone();
    await db.batch([
      db.prepare('UPDATE applications SET needs_review = 0 WHERE phone_e164 = ?').bind(entry.phone_e164),
      recordLine(db, { actor, action: 'review', person: entry.id }),
    ]);
    return done();
  },

  async correct({ db, actor, form }) {
    const text = valueOf(readForm(file), 'src/content/form.yaml').fields;
    const wrong = (['full_name', 'phone', 'email', 'area'] as const).filter((name) => !checks[name](form.get(name) ?? ''));
    if (wrong.length > 0) return refuse(422, { errors: Object.fromEntries(wrong.map((name) => [name, words(text[name].error)])) });
    const entry = await find(db, form);
    if (!entry) return gone();

    const get = (name: string) => tidy(form.get(name) ?? '');
    const after = { full_name: get('full_name'), phone: toE164(get('phone'))!, email: get('email').toLowerCase(), area: get('area') };
    const before = { full_name: entry.full_name, phone: entry.phone_e164, email: entry.email, area: entry.area };
    const changed = (Object.keys(after) as (keyof typeof after)[]).filter((name) => after[name] !== before[name]);
    if (changed.length === 0) return done();

    if (changed.includes('phone')) {
      const taken = await db.prepare('SELECT 1 AS found FROM applications WHERE phone_e164 = ? LIMIT 1').bind(after.phone).first();
      if (taken) return refuse(422, { errors: { phone: 'Someone else on the list has this number.' } });
    }
    await db.batch([
      db.prepare('UPDATE applications SET full_name = ?, email = ?, area = ? WHERE id = ?').bind(after.full_name, after.email, after.area, entry.id),
      // The number is what ties someone's entries together.
      db.prepare('UPDATE applications SET phone_e164 = ?, updated_at = ? WHERE phone_e164 = ?').bind(after.phone, now(), before.phone),
      recordLine(db, { actor, action: 'correct', person: entry.id, detail: changed.join(', ') }),
    ]);
    return done();
  },

  async erase({ db, actor, form }) {
    const entry = await find(db, form);
    if (!entry) return gone();
    const all = await db.prepare('SELECT count(*) AS n FROM applications WHERE phone_e164 = ?').bind(entry.phone_e164).first<{ n: number }>();
    await db.batch([
      db.prepare('DELETE FROM applications WHERE phone_e164 = ?').bind(entry.phone_e164),
      recordLine(db, { actor, action: 'erase', person: entry.id, detail: howMany(all?.n ?? 0, 'entry', 'entries') }),
    ]);
    return done();
  },

  /** The people in the current filter as a file for Excel or Google Sheets. */
  async export({ db, actor, form }) {
    const { people } = await findPeople(db, readFilter(form), { most: 100_000 });
    await recordLine(db, { actor, action: 'export', detail: howMany(people.length, 'person', 'people') }).run();

    const csv = toCsv([
      ['Joined (IST)', 'Status', 'Name', 'Phone', 'Email', 'Area', 'Games', 'WhatsApp updates', 'Source', 'Campaign', 'Notes'],
      ...people.map((each) => [
        istForSpreadsheet(each.joined),
        statusName(each.status),
        each.full_name,
        csvPhone(each.phone_e164),
        each.email,
        each.area,
        (JSON.parse(each.games) as string[]).join(', '),
        each.whatsapp_opt_in ? 'Yes' : 'No',
        each.source,
        each.campaign,
        each.notes,
      ]),
    ]);
    const today = istForSpreadsheet(now()).slice(0, 10);
    return new Response(csv, {
      headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="meridian-nine-waitlist-${today}.csv"` },
    });
  },
};

const now = () => new Date().toISOString();
const find = (db: D1Database, form: URLSearchParams) =>
  db.prepare('SELECT * FROM applications WHERE id = ?').bind(form.get('id') ?? '').first<Entry>();
