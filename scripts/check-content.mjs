// Checks the words on the built pages before they can go public. Run by "npm run build".
// The rules are in src/lib/content-rules.ts and come from section 11.6 of the brief.
import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { contentProblems } from '../src/lib/content-rules.ts';
import { describeProblems, readSite } from '../src/lib/read-site.ts';
import { annotate } from './annotate.mjs';

const built = '.cloudflare/output/v1/workers/default/assets';
const { site, problems } = readSite(readFileSync('src/content/site.yaml', 'utf8'));

if (!site) {
  fail(describeProblems(problems));
} else if (site.mode === 'locked' || site.mode === 'paused') {
  // These two must always build, so that nothing can hold up an emergency pause.
  console.log(`Mode is "${site.mode}", so there is no public copy to check.`);
} else {
  checkPages(site);
}

function checkPages({ mode, venue }) {
  const pages = globSync('**/*.html', { cwd: built })
    .map((file) => ({ file, path: `/${file.replace(/(^|\/)index\.html$|\.html$/, '')}` }))
    .sort((a, b) => (a.path < b.path ? -1 : 1));
  if (pages.length === 0) return fail(`No built pages were found in ${built}.`);

  const hidden = mode === 'open' ? [] : [venue.address, venue.mapUrl].filter(Boolean);
  const found = pages.flatMap(({ file, path }) =>
    contentProblems(path, readFileSync(join(built, file), 'utf8'), hidden).map((problem) => ({ path, problem })),
  );
  if (found.length === 0) return console.log(`The words on ${pages.length} pages are fine.`);

  for (const { path, problem } of found) annotate(problem, { title: path });
  fail([`The pages can’t be published in "${mode}" mode yet:`, ...found.map(({ path, problem }) => `  ${path}: ${problem}`)].join('\n'));
}

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}
