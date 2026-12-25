// npm run offline-copy -- <version>: makes the offline copy of the website and checks it. See docs/OFFLINE-COPY.md.
import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { relative } from 'node:path';
import { buildSite, copyOf, publishedFile } from '../tests/support/build.ts';
import { makeAppFolder } from './app-folder.ts';
import { checkZip } from './check.ts';
import { pack } from './copy.ts';

const version = Number(process.argv[2]);
if (!Number.isInteger(version) || version < 1) stop('Say which version this is, like: npm run offline-copy -- 3');
const run = (program: string, ...options: string[]) => execFileSync(program, options, { encoding: 'utf8', env: { ...process.env, TZ: 'Asia/Kolkata' } }).trim();
const date = run('date', '+%d-%m-%Y');

// Built in a folder of its own, so that this draft never lies where a finished site waits to be published.
const { ok, log } = await buildSite('offline-site', readFileSync('src/content/site.yaml', 'utf8'), 'offline');
if (!ok) stop(log);
const [app, out] = [copyOf('offline-app'), copyOf('offline-copy')];
for (const folder of [app, out]) rmSync(folder, { recursive: true, force: true });
const { problems } = makeAppFolder(publishedFile('offline-site'), app);
if (problems.length > 0) stop(problems.join('\n'));
const zip = pack(app, out, { version, date });

if (!(await checkZip(zip))) stop('This copy is not good enough to hand over.');
const unsaved = run('git', 'status', '--porcelain') ? ', with changes that are not committed yet. Commit them and make it again before handing it over' : '';
console.log(`\nVersion ${version}, built ${date} from commit ${run('git', 'rev-parse', '--short', 'HEAD')}${unsaved}.\n${relative('.', zip)}`);

function stop(why: string): never {
  console.error(why);
  process.exit(1);
}
