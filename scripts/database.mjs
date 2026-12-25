// Gets the applicant list's database ready before the site is uploaded: finds it by its name, makes it the
// first time, and applies new files from migrations/. The steps after this one read its ID from DATABASE_ID,
// which cloudflare.config.ts uses. Used as: node scripts/database.mjs <public|preview>
import { spawnSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readSite, siteFile } from '../src/lib/read-site.ts';
import { describeProblems } from '../src/lib/read-yaml.ts';
import { annotate } from './annotate.mjs';

const kind = process.argv[2];
const name = { public: 'meridian-nine', preview: 'meridian-nine-preview' }[kind];
if (!name) throw new Error('Say which database: public or preview.');

const { site, problems } = readSite(readFileSync(siteFile, 'utf8'));
if (!site) throw new Error(describeProblems(problems, siteFile));
/** Only a public form depends on the database. A locked or paused site must always be published. */
const needed = kind === 'public' && (site.mode === 'waitlist' || site.mode === 'open');

let id;
try {
  id = find() ?? create();
  update(id);
  if (kind === 'preview') cf('query', id, '--body', JSON.stringify({ sql: readFileSync(new URL('preview-people.sql', import.meta.url), 'utf8') }));
  console.log(`The database ${name} is ready.`);
} catch (error) {
  const message = [
    `${error.message}${error.message.endsWith('.') ? '' : '.'}`,
    needed ? 'Nothing was published.' : 'The site goes on without it for now, so until the next run the form and the admin list may not work.',
  ].join(' ');
  annotate(message, { level: needed ? 'error' : 'warning', title: 'The database is not ready' });
  console.error(message);
  if (needed) process.exit(1);
}

const line = `DATABASE_ID=${id ?? 'none'}\n`;
if (process.env.GITHUB_ENV) appendFileSync(process.env.GITHUB_ENV, line);
else console.log(line);

function find() {
  // Cloudflare finds every name with these words in it.
  return cf('list', '--name', name).find((database) => database.name === name)?.uuid;
}

function create() {
  console.log(`Making the database ${name}, in Asia.`);
  return cf('create', '--name', name, '--primary-location-hint', 'apac').uuid;
}

function update(id) {
  const fresh = cf('migrations', 'list', id, '--dir', 'migrations');
  if (fresh.length === 0) return;
  // Cloudflare can take a database back to any recent moment. This is the last one before the change.
  const { bookmark } = cf('time-travel', 'get-bookmark', id);
  console.log(`To go back to before this change, use the bookmark ${bookmark}. docs/RUNBOOK.md says how.`);
  for (const { name } of cf('migrations', 'apply', id, '--dir', 'migrations')) console.log(`Applied ${name}.`);
}

/** Runs Cloudflare's own tool, and returns what it answers. */
function cf(...words) {
  const tool = join(import.meta.dirname, '../node_modules/.bin/cf');
  // A pause can't wait for a database that doesn't answer.
  const { status, stdout, stderr, error } = spawnSync(tool, ['d1', ...words], { encoding: 'utf8', timeout: 60_000 });
  if (error?.code === 'ETIMEDOUT') throw new Error('Cloudflare’s databases did not answer within a minute');
  if (error) throw error;
  if (status === 0) return JSON.parse(stdout);

  const problem = stderr.split('\n').flatMap((line) => (line.startsWith('{"error"') ? [JSON.parse(line).error] : []))[0];
  if (problem?.status === 401 || problem?.status === 403) {
    throw new Error('The Cloudflare token may not use databases. Give it that permission: docs/SETUP.md, step 5 for Cloudflare');
  }
  // Some commands give the whole answer instead, with the reason somewhere inside.
  const reason = problem?.message.match(/"message": "((?:[^"\\]|\\.)*)"/)?.[1] ?? problem?.message ?? stderr.trim();
  throw new Error(`Cloudflare’s databases answered: ${reason || 'nothing'}`);
}
