// Stands in for the part of Cloudflare's API that looks after databases, with real databases behind it.
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { DatabaseSync } from 'node:sqlite';

export type Stand = Awaited<ReturnType<typeof standIn>>;

export async function standIn() {
  const databases = new Map<string, { name: string; db: DatabaseSync; hint: unknown }>();
  const cloudflare = {
    databases,
    /** What it was asked, in order. */
    asked: [] as string[],
    /** Whether the token may touch databases, and whether Cloudflare is up at all. */
    allowed: true,
    up: true,
    named: (name: string) => [...databases.values()].find((each) => each.name === name)?.db,
  };

  const server = createServer(async (request, response) => {
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(chunk as Buffer);
    const body = chunks.length > 0 ? JSON.parse(Buffer.concat(chunks).toString()) : {};
    const { pathname, searchParams } = new URL(request.url!, 'http://localhost');
    const path = pathname.replace(/^\/accounts\/[^/]+\/d1\/database/, '');
    const answer = (status: number, result: unknown, error?: { code: number; message: string }) =>
      response
        .writeHead(status, { 'content-type': 'application/json' })
        .end(JSON.stringify({ success: !error, errors: error ? [error] : [], messages: [], result }));

    cloudflare.asked.push(`${request.method} ${path.replace(/[0-9a-f-]{36}/, 'ID')}`);
    if (!cloudflare.up) return answer(500, null, { code: 7500, message: 'Something went wrong on our side' });
    if (!cloudflare.allowed) return answer(403, null, { code: 10000, message: 'Authentication error' });

    const describe = ([uuid, { name }]: [string, { name: string }]) => ({ uuid, name, created_at: '2026-12-24T00:00:00Z', version: 'production' });
    if (path === '' && request.method === 'GET') {
      // Like the real one, this finds every name that has the words in it, not only the exact one.
      return answer(200, [...databases].map(describe).filter(({ name }) => name.includes(searchParams.get('name') ?? '')));
    }
    if (path === '' && request.method === 'POST') {
      const uuid = crypto.randomUUID();
      databases.set(uuid, { name: body.name, db: new DatabaseSync(':memory:'), hint: body.primary_location_hint });
      return answer(200, describe([uuid, databases.get(uuid)!]));
    }
    const found = databases.get(path.split('/')[1] ?? '');
    if (!found) return answer(404, null, { code: 7404, message: 'The database could not be found' });
    if (path.endsWith('/time_travel/bookmark')) return answer(200, { bookmark: '00000001-00000002-made-up-bookmark' });
    if (path.endsWith('/query')) {
      try {
        // All of it, or none of it.
        found.db.exec('BEGIN');
        const results = (body.batch ?? [body]).map(({ sql }: { sql: string }) => run(found.db, sql)).flat();
        found.db.exec('COMMIT');
        return answer(200, results);
      } catch (error) {
        found.db.exec('ROLLBACK');
        return answer(400, null, { code: 7500, message: (error as Error).message });
      }
    }
    return answer(404, null, { code: 7000, message: `No stand-in for ${request.method} ${path}` });
  });
  await new Promise<void>((ready) => server.listen(0, '127.0.0.1', ready));

  return Object.assign(cloudflare, {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    stop: () => {
      server.closeAllConnections();
      return new Promise((done) => server.close(done));
    },
  });
}

function run(db: DatabaseSync, sql: string) {
  if (/^\s*(--.*\n|\s)*SELECT/i.test(sql)) return [{ success: true, results: db.prepare(sql).all(), meta: {} }];
  db.exec(sql);
  return [{ success: true, results: [], meta: {} }];
}
