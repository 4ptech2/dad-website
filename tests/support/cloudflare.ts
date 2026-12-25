// Stands in for the parts of Cloudflare that our tools talk to: databases, with real ones behind them, and
// the place where a finished site is published.
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export type Stand = Awaited<ReturnType<typeof standIn>>;
type Question = { method: string; path: string; search: URLSearchParams; sent: Response };
type Answer = { result: unknown } | { status: number; code: number; message: string };

export async function standIn() {
  const folder = mkdtempSync(join(tmpdir(), 'cloudflare-'));
  const databases = databasesIn(folder, () => cloudflare.restores);
  const publishing = publisher();
  const cloudflare = {
    databases: databases.all,
    named: (name: string) => [...databases.all.values()].find((each) => each.name === name)?.db,
    /** What was published last: the text of every file, and the note that came with it. */
    online: () => publishing.online,
    /** What it was asked, in order. */
    asked: [] as string[],
    /** Whether the token may touch databases, and whether Cloudflare is up at all. */
    allowed: true,
    up: true,
    /** Whether going back to a restore point works, or only seems to. */
    restores: true,
  };

  const server = createServer(async (request, response) => {
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(chunk as Buffer);
    const { pathname, searchParams: search } = new URL(request.url!, 'http://localhost');
    const [, part, path] = pathname.match(/^\/accounts\/[^/]+\/(workers|d1\/database)(.*)$/) as [string, string, string];
    const question = {
      method: request.method!,
      path,
      search,
      sent: new Response(Buffer.concat(chunks), { headers: { 'content-type': request.headers['content-type'] ?? '' } }),
    };
    cloudflare.asked.push(`${question.method} ${path.replace(/[0-9a-f-]{36}/, 'ID')}`);

    let answer: Answer;
    if (!cloudflare.up) answer = { status: 500, code: 7500, message: 'Something went wrong on our side' };
    else if (part === 'workers') answer = await publishing.answer(question);
    else if (!cloudflare.allowed) answer = { status: 403, code: 10000, message: 'Authentication error' };
    else answer = await databases.answer(question);

    const errors = 'result' in answer ? [] : [{ code: answer.code, message: answer.message }];
    response
      .writeHead('result' in answer ? 200 : answer.status, { 'content-type': 'application/json' })
      .end(JSON.stringify({ success: errors.length === 0, errors, messages: [], result: 'result' in answer ? answer.result : null }));
  });
  await new Promise<void>((ready) => server.listen(0, '127.0.0.1', ready));

  return Object.assign(cloudflare, {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    stop: async () => {
      server.closeAllConnections();
      await new Promise((done) => server.close(done));
      rmSync(folder, { recursive: true });
    },
  });
}

/** Cloudflare's databases. Restore points are kept in the folder. */
function databasesIn(folder: string, restores: () => boolean) {
  const all = new Map<string, { name: string; db: DatabaseSync; hint: unknown }>();
  let points = 0;

  const describe = ([uuid, { name }]: [string, { name: string }]) => ({ uuid, name, created_at: '2026-12-24T00:00:00Z', version: 'production' });
  /** Like the real one, this gives the rows of each question. Changes are done in one go, and give none. */
  const run = (db: DatabaseSync, sql: string) => {
    const statements = sql.split(/;\s*/).filter(Boolean);
    const areQuestions = statements.every((statement) => /^\s*(--.*\n|\s)*SELECT/i.test(statement));
    if (!areQuestions) db.exec(sql);
    return (areQuestions ? statements : ['']).map((question) => ({ success: true, results: question ? db.prepare(question).all() : [], meta: {} }));
  };
  const restorePoint = (db: DatabaseSync) => {
    const bookmark = `0000000${++points}-made-up-bookmark`;
    db.exec(`VACUUM INTO '${join(folder, bookmark)}'`);
    return bookmark;
  };

  async function answer({ method, path, search, sent }: Question): Promise<Answer> {
    const body = method === 'POST' && !path.includes('time_travel') ? await sent.json() : {};
    // Like the real one, this finds every name that has the words in it, not only the exact one.
    if (path === '' && method === 'GET') return { result: [...all].map(describe).filter(({ name }) => name.includes(search.get('name') ?? '')) };
    if (path === '' && method === 'POST') {
      const uuid = crypto.randomUUID();
      all.set(uuid, { name: body.name, db: new DatabaseSync(':memory:'), hint: body.primary_location_hint });
      return { result: describe([uuid, all.get(uuid)!]) };
    }

    const [, id = '', action] = path.match(/^\/([^/]+)\/?(.*)$/) ?? [];
    const found = all.get(id);
    if (!found) return { status: 404, code: 7404, message: 'The database could not be found' };
    if (method === 'DELETE') {
      all.delete(id);
      return { result: null };
    }
    if (action === 'time_travel/bookmark') return { result: { bookmark: restorePoint(found.db) } };
    if (action === 'time_travel/restore') {
      const previous = restorePoint(found.db);
      const copy = join(folder, `${id}-${previous}`);
      cpSync(join(folder, search.get('bookmark')!), copy);
      if (restores()) found.db = new DatabaseSync(copy);
      return { result: { bookmark: search.get('bookmark'), previous_bookmark: previous, message: 'Restored' } };
    }
    if (action !== 'query') return { status: 404, code: 7000, message: `No stand-in for ${method} ${path}` };
    try {
      // All of it, or none of it.
      found.db.exec('BEGIN');
      const results = (body.batch ?? [body]).flatMap(({ sql }: { sql: string }) => run(found.db, sql));
      found.db.exec('COMMIT');
      return { result: results };
    } catch (error) {
      found.db.exec('ROLLBACK');
      return { status: 400, code: 7500, message: (error as Error).message };
    }
  }
  return { all, answer };
}

/** The place a finished site goes to, with a first version in it that somebody made in the dashboard. */
function publisher() {
  let paths: [string, { hash: string }][] = [];
  const contents: Record<string, string> = {};
  let uploaded = { pages: {} as Record<string, string>, note: undefined as string | undefined };
  const publishing = { online: null as typeof uploaded | null, answer };

  async function answer({ method, path, sent }: Question): Promise<Answer> {
    const [, action] = path.match(/^\/scripts\/meridian-nine\/(.+)$/) ?? [];
    switch (`${method} ${action ?? path}`) {
      case 'POST assets-upload-session':
        paths = Object.entries((await sent.json()).manifest);
        return { result: { jwt: 'x.e30.x', buckets: [paths.map(([, { hash }]) => hash)] } };
      case 'POST /assets/upload':
        for (const [hash, file] of await sent.formData()) contents[hash] = Buffer.from(typeof file === 'string' ? file : await file.text(), 'base64').toString();
        return { result: { jwt: 'x.e30.x' } };
      case 'POST versions': {
        const { annotations } = JSON.parse(String((await sent.formData()).get('metadata')));
        uploaded = { pages: Object.fromEntries(paths.map(([name, { hash }]) => [name, contents[hash]!])), note: annotations?.['workers/message'] };
        return { result: { id: 'v1', number: 2, startup_time_ms: 1, metadata: {}, resources: { bindings: [], script: { handlers: [] }, script_runtime: {} } } };
      }
      case 'POST deployments':
        publishing.online = uploaded;
        return { result: { id: 'd1' } };
      case 'GET deployments':
        return { result: { deployments: [{ id: 'd0', source: 'dash', strategy: 'percentage', created_on: '2026-12-24T00:00:00Z', versions: [{ version_id: 'v0', percentage: 100 }] }] } };
      case 'GET /services/meridian-nine':
        return { result: { default_environment: { environment: 'production', script: { id: 'meridian-nine', last_deployed_from: 'dash' } } } };
      case 'GET schedules':
        return { result: { schedules: [] } };
      case 'GET /workers/meridian-nine':
        return { result: { id: 'w', name: 'meridian-nine', subdomain: { enabled: true, previews_enabled: true } } };
      case 'GET bindings':
      case 'GET secrets':
        return { result: [] };
      default:
        return { result: {} };
    }
  }
  return publishing;
}
