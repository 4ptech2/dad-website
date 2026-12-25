// Looks at the videos that are switched on, in the place where they are stored: can every phone play them?
// This needs the internet, so it isn't part of "npm run check". GitHub runs it for every pull request.
import { readFileSync } from 'node:fs';
import { setTimeout as pause } from 'node:timers/promises';
import { readSite, siteFile } from '../src/lib/read-site.ts';
import { readVideos } from '../src/lib/read-words.ts';
import { whereIs } from '../src/lib/read-yaml.ts';
import { switchedOn, videosFile } from '../src/lib/videos.ts';
import { annotate } from './annotate.mjs';
import { readMp4 } from './mp4.mjs';

const MB = 1024 * 1024;

/** What is wrong with the video at an address that should last this many seconds. Empty means that it is fine. */
export async function videoProblems(address, seconds, { pauseSeconds = 1 } = {}) {
  /** One piece of the file. Tried three times, because one lost connection says nothing about the video. */
  const ask = async (start, length) => {
    for (let left = 2; ; left--) {
      try {
        const response = await fetch(address, { headers: { range: `bytes=${start}-${start + length - 1}` }, signal: AbortSignal.timeout(20_000) });
        const { status, headers, body } = response;
        if (status === 206) return { status, headers, data: Buffer.from(await response.arrayBuffer()) };
        await body?.cancel(); // this could be the whole file
        return { status, headers, data: Buffer.alloc(0) };
      } catch (error) {
        if (left === 0) throw error;
        await pause(pauseSeconds * 1000);
      }
    }
  };

  try {
    const { status, headers } = await ask(0, 16);
    if (status === 404) return [error('There is no file with this name in Cloudflare. Upload it, with exactly this name.')];
    if (status !== 200 && status !== 206) {
      return [{ level: 'warning', message: `Cloudflare answered this check with status ${status}, so the file was not looked at. Open this address on a phone to see whether it plays.` }];
    }
    const type = headers.get('content-type');
    if (!type?.startsWith('video/mp4')) return [error(`Cloudflare gives this file as “${type}”, not as “video/mp4”. Upload it again in the dashboard.`)];
    if (status === 200) return [error('iPhones ask for a video in pieces, and this address only gives the whole file. Is it stored in Cloudflare’s R2?')];

    const video = await readMp4(async (start, length) => (await ask(start, length)).data);
    if (!video) return [error('This is not an MP4 video, whatever its name says.')];
    return fileProblems(video, Number(headers.get('content-range').split('/')[1]), seconds).map(error);
  } catch ({ name, cause }) {
    return [error(`This address can’t be reached (${cause?.code ?? name}).`)];
  }
}

const error = (message) => ({ level: 'error', message });

/** Section 10 of the brief says what a video has to be. */
function fileProblems({ picture, sound, width, height, startsLate, ...video }, size, seconds) {
  const problems = [];
  if (picture === 'hvc1' || picture === 'hev1') problems.push('The picture is saved as HEVC, which many Android phones can’t play. Save the video again as H.264.');
  else if (picture !== 'avc1' && picture !== 'avc3') problems.push(`The picture is saved as “${picture}”. Save the video again as H.264, which every phone can play.`);

  if (!sound) problems.push('The video has no sound.');
  else if (sound !== 'mp4a') problems.push(`The sound is saved as “${sound}”. Save the video again with AAC sound, which every phone can play.`);

  const thisOne = `This one is ${width} × ${height}.`;
  if (Math.abs(width / height - 4 / 5) > 0.01) problems.push(`The video should be 4 wide to 5 high, like 720 × 900. ${thisOne}`);
  else if (width < 720) problems.push(`The video should be at least 720 wide. ${thisOne}`);

  if (size > 10 * MB) {
    problems.push(`The file is ${Math.ceil((size / MB) * 10) / 10} MB, and 10 MB is the most that is fair to people on a phone. Save the video 720 wide, or with a lower quality.`);
  }
  if (startsLate) {
    problems.push('The video starts late, because phones need the end of this file first. Save it again for the web. Some apps call that “fast start” or “web optimised”.');
  }
  if (video.seconds === 0) problems.push('The file is made of many small parts, for streaming. Save the video again as a normal MP4.');
  else if (Math.abs(video.seconds - seconds) > 1) problems.push(`The video lasts ${Math.round(video.seconds)} seconds, but videos.yaml says ${seconds}.`);
  return problems;
}

if (import.meta.main) {
  const { site } = readSite(readFileSync(siteFile, 'utf8'));
  const text = readFileSync(videosFile, 'utf8');
  const videos = readVideos(text).value ?? [];
  // A paused site shows no videos, and nothing may hold it up. "npm run check" explains any slip in the two files.
  const wanted = site?.media && site.mode !== 'paused' ? switchedOn(site, videos) : [];

  const found = await Promise.all(
    wanted.map(async (video) => {
      const address = `${site.media}/${video.file}`;
      const { line } = whereIs(text, [videos.indexOf(video), 'file']);
      return (await videoProblems(address, video.seconds)).map(({ level, message }) => ({ level, line, message: `${address}: ${message}` }));
    }),
  );
  const problems = found.flat();
  for (const { level, line, message } of problems) annotate(message, { level, file: videosFile, line, title: 'Videos' });

  const lines = (level) => problems.filter((problem) => problem.level === level).map(({ message }) => `  ${message}`);
  if (lines('warning').length > 0) console.log(['Not looked at:', ...lines('warning')].join('\n'));
  if (lines('error').length > 0) {
    console.error(['The videos can’t go online yet:', ...lines('error')].join('\n'));
    process.exitCode = 1;
  } else if (wanted.length === 0) {
    console.log('There is no video to look at.');
  } else if (problems.length === 0) {
    console.log(wanted.length === 1 ? 'The video can be played on every phone.' : 'The videos can be played on every phone.');
  }
}
