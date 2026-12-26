// Checks the videos that are switched on, and the pictures and captions in src/content/videos. Run by "npm run check".
// The video files are not in this project. check-media.mjs looks at those.
import { readFileSync } from 'node:fs';
import { readSite, siteFile } from '../src/lib/read-site.ts';
import { readVideos } from '../src/lib/read-words.ts';
import { describeProblems } from '../src/lib/read-yaml.ts';
import { describeSlips, emptyPlaces, switchedOn, videoSlips, videosFile } from '../src/lib/videos.ts';
import { annotate } from './annotate.mjs';

const { site, problems } = readSite(readFileSync(siteFile, 'utf8'));
const list = readVideos(readFileSync(videosFile, 'utf8'));

if (!site) fail(describeProblems(problems, siteFile));
else if (!list.value) fail(describeProblems(list.problems, videosFile));
else await check(site, list.value);

// Nothing may hold up an emergency pause: the paused site shows no videos.
if (site?.mode === 'paused') process.exitCode = 0;

async function check(site, videos) {
  const slips = await videoSlips(site, videos);
  if (slips.length > 0) {
    for (const { file, line, message } of slips) annotate(message, { file, line, title: 'Videos' });
    return fail(describeSlips(slips));
  }
  const count = switchedOn(site, videos).length;
  if (count === 0) console.log('No video is switched on.');
  else if (count === 1) console.log('1 video is switched on, and its picture and captions are fine.');
  else console.log(`${count} videos are switched on, and their pictures and captions are fine.`);

  // Worth knowing before the public sees it, but the owner decides.
  if (site.mode !== 'waitlist' && site.mode !== 'open') return;
  for (const { title } of emptyPlaces(site, videos)) {
    const message = `The public will see an empty place for “${title}”. To hide it until the video is ready, set its “show” to nothing.`;
    annotate(message, { file: videosFile, title: 'Videos', level: 'warning' });
    console.log(message);
  }
}

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}
