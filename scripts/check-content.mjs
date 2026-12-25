// Checks the words on the built pages, and in the captions of the videos, before they can go public. Run by "npm run build".
// The rules are in src/lib/content-rules.ts and come from section 11.6 of the brief.
import { globSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { readCaptions } from '../src/lib/captions.ts';
import { contentProblems } from '../src/lib/content-rules.ts';
import { readSite, siteFile } from '../src/lib/read-site.ts';
import { describeProblems } from '../src/lib/read-yaml.ts';
import { annotate } from './annotate.mjs';

const built = '.cloudflare/output/v1/workers/default/assets';
const draft = (process.env.SITE_BUILD || 'public') !== 'public';
const { site, problems } = readSite(readFileSync(siteFile, 'utf8'));

if (!site) {
  fail(describeProblems(problems, siteFile));
} else if (site.mode === 'paused' || (site.mode === 'locked' && !draft)) {
  // These two must always build, so that nothing can hold up an emergency pause.
  console.log(`Mode is "${site.mode}", so there is no public copy to check.`);
} else {
  checkPages(site);
}

function checkPages({ mode, venue }) {
  const read = (file) => readFileSync(join(built, file), 'utf8');
  const pages = globSync('**/*.html', { cwd: built })
    .map((file) => ({ path: `/${file.replace(/(^|\/)index\.html$|\.html$/, '')}`, words: read(file) }))
    .sort((a, b) => (a.path < b.path ? -1 : 1));
  if (pages.length === 0) return fail(`No built pages were found in ${built}.`);
  const videos = globSync('**/*.vtt', { cwd: built })
    .sort()
    .map((file) => ({ path: `The captions of ${basename(file).split('.')[0]}`, words: readCaptions(read(file)).words }));

  const hidden = mode === 'open' ? [] : [venue.address, venue.mapUrl].filter(Boolean);
  const found = [...pages, ...videos].flatMap(({ path, words }) =>
    contentProblems(path, words, hidden, draft).map((problem) => ({ path, problem })),
  );
  if (found.length === 0) {
    const count = (some, name) => `${some.length} ${name}${some.length === 1 ? '' : 's'}`;
    const fine = `The words on ${count(pages, 'page')}${videos.length > 0 ? ` and in ${count(videos, 'video')}` : ''} are fine.`;
    return console.log(draft ? `${fine} Open questions are allowed in a draft.` : fine);
  }

  for (const { path, problem } of found) annotate(problem, { title: path });
  const heading = draft ? 'These words have to change:' : `The pages can’t be published in "${mode}" mode yet:`;
  fail([heading, ...found.map(({ path, problem }) => `  ${path}: ${problem}`)].join('\n'));
}

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}
