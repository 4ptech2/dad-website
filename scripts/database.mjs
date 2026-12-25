// Gets the applicant list's database ready before the site is uploaded: finds it by its name, makes it the
// first time, and applies new files from migrations/. The steps after this one read its ID from DATABASE_ID,
// which cloudflare.config.ts uses. Used as: node scripts/database.mjs <public|preview>
import { appendFileSync, readFileSync } from 'node:fs';
import { readSite, siteFile } from '../src/lib/read-site.ts';
import { describeProblems } from '../src/lib/read-yaml.ts';
import { annotate } from './annotate.mjs';
import { create, d1, find, people, query } from './d1.mjs';

const kind = process.argv[2];
const name = { public: 'meridian-nine', preview: 'meridian-nine-preview' }[kind];
if (!name) throw new Error('Say which database: public or preview.');

const { site, problems } = readSite(readFileSync(siteFile, 'utf8'));
if (!site) throw new Error(describeProblems(problems, siteFile));
/** Only a public form depends on the database. A locked or paused site must always be published. */
const needed = kind === 'public' && (site.mode === 'waitlist' || site.mode === 'open');

let id;
try {
  id = find(name) ?? makeIt();
  update(id);
  if (kind === 'preview') query(id, readFileSync(people, 'utf8'));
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

function makeIt() {
  console.log(`Making the database ${name}, in Asia.`);
  return create(name);
}

function update(id) {
  const fresh = d1('migrations', 'list', id, '--dir', 'migrations');
  if (fresh.length === 0) return;
  // Cloudflare can take a database back to any recent moment. This is the last one before the change.
  const { bookmark } = d1('time-travel', 'get-bookmark', id);
  console.log(`To go back to before this change, use the bookmark ${bookmark}. docs/RUNBOOK.md says how.`);
  for (const { name } of d1('migrations', 'apply', id, '--dir', 'migrations')) console.log(`Applied ${name}.`);
}
