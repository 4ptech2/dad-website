import type { D1Database, D1PreparedStatement } from '@cloudflare/workers-types';

export type Action = 'view' | 'status' | 'note' | 'review' | 'correct' | 'export' | 'erase';

/** Who did what in the admin list. "detail" never holds a name, number, address or note. */
export type AdminEvent = { actor: string; action: Action; person?: string; detail?: string };

export const recordLine = (db: D1Database, { actor, action, person, detail }: AdminEvent): D1PreparedStatement =>
  db
    .prepare('INSERT INTO admin_events (at, actor, action, application_id, detail) VALUES (?, ?, ?, ?, ?)')
    .bind(new Date().toISOString(), actor, action, person ?? null, detail ?? null);

export const howMany = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
