// The videos on the home page: section 10 of the brief. The video files are stored in Cloudflare. A still picture and
// the captions of each are in src/content/videos, so that both are checked before anything goes online.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { extname, join, parse } from 'node:path';
import sharp from 'sharp';
import { readCaptions } from './captions.ts';
import { fingerprint } from './fingerprint.ts';
import { siteFile } from './read-site.ts';
import { readVideos, type VideoWords } from './read-words.ts';
import { describeProblems, whereIs } from './read-yaml.ts';
import type { Site } from './site-schema.ts';

export const videosFile = 'src/content/videos.yaml';
const folder = 'src/content/videos';

export type Slip = { file: string; line?: number; setting?: string; message: string };

/** The videos that have a drawn picture to stand in for them: see "places" in pictures.ts. */
export const drawn = ['seat-fee', 'first-visit'] as const;
const isDrawn = (id: string): id is (typeof drawn)[number] => drawn.some((each) => each === id);

/** The videos that should play on the page. One line in site.yaml takes all of them off at once. */
export const switchedOn = (site: Site, videos: VideoWords) => (site.features.videos ? videos.filter(({ show }) => show === 'video') : []);

/** The places that wait for a video. */
export const emptyPlaces = (site: Site, videos: VideoWords) => (site.features.videos ? videos.filter(({ show }) => show === 'place') : []);

/** What the home page needs to know about a video, or about its place. "file", "poster" and "captions" are addresses. */
export type ShownVideo = { title: string } & (
  | { show: 'place'; id: (typeof drawn)[number] }
  | { show: 'video'; id: string; seconds: number; file: string; poster: string; captions: string }
);

/** The videos for the home page, and the pictures and captions to publish with them. */
export async function publishVideos(site: Site, root: string): Promise<{ videos: ShownVideo[]; files: Record<string, string | Buffer> }> {
  const { value, problems } = readVideos(readFileSync(join(root, videosFile), 'utf8'));
  if (!value) throw new Error(describeProblems(problems, videosFile));
  // Without the address where they are stored, no video could play, so none shows. "npm run check" says so.
  const playing = site.media ? switchedOn(site, value) : [];
  const wanted = value.filter((video) => playing.includes(video) || emptyPlaces(site, value).includes(video));
  const slips = playing.length > 0 ? await videoSlips(site, value, root) : placeSlips(site, value, root);
  if (slips.length > 0) throw new Error(describeSlips(slips));

  const files: Record<string, string | Buffer> = {};
  /** Among Astro's own files, which browsers keep. */
  const publish = (name: string, type: string, content: string | Buffer) => {
    const file = `_astro/${parse(name).name}.${fingerprint(content)}.${type}`;
    files[file] = content;
    return `/${file}`;
  };
  const videos: ShownVideo[] = [];
  for (const { id, title, seconds, file, poster, captions } of wanted) {
    if (!playing.some((video) => video.id === id)) {
      if (isDrawn(id)) videos.push({ show: 'place', id, title });
      continue;
    }
    const read = (name: string) => readFileSync(join(root, folder, name));
    videos.push({
      show: 'video',
      id,
      title,
      seconds: seconds ?? 0, // videoSlips makes sure that it is filled in
      file: `${site.media}/${file}`,
      poster: publish(poster, 'avif', await forPhones(read(poster))),
      captions: publish(captions, 'vtt', read(captions)),
    });
  }
  return { videos, files };
}

/** The still picture as section 10 of the brief asks for it: AVIF, and 60 KB or less. */
async function forPhones(picture: Buffer): Promise<Buffer> {
  const small = sharp(picture).autoOrient().resize(720, 900);
  for (let quality = 60; ; quality -= 10) {
    const file = await small.clone().avif({ quality }).toBuffer();
    if (file.byteLength <= 60_000 || quality <= 10) return file;
  }
}

/** A line of a file, for a message about it. */
const lineIn = (root: string, file: string, ...path: (string | number)[]) => ({ file, ...whereIs(readFileSync(join(root, file)).toString(), path) });

/** A place needs a drawn picture, and nothing else. */
const placeSlips = (site: Site, videos: VideoWords, root: string): Slip[] =>
  emptyPlaces(site, videos)
    .filter(({ id }) => !isDrawn(id))
    .map((video) => ({
      ...lineIn(root, videosFile, videos.indexOf(video), 'show'),
      message: 'No picture is drawn for the place of this video, so “show” can only be nothing or video.',
    }));

/** What is wrong with the files in src/content/videos, and what a video that is switched on still needs. */
export async function videoSlips(site: Site, videos: VideoWords, root = '.'): Promise<Slip[]> {
  const read = (file: string) => readFileSync(join(root, file));
  const at = (file: string, ...path: (string | number)[]) => lineIn(root, file, ...path);
  // Git doesn't keep an empty folder, so it may not be there.
  const names = existsSync(join(root, folder)) ? readdirSync(join(root, folder)).filter((name) => name !== 'README.md').sort() : [];

  const slips = placeSlips(site, videos, root);
  for (const name of names) {
    const file = `${folder}/${name}`;
    const slip = await fileSlip(name, read(file));
    if (slip) slips.push({ file, ...slip });
  }

  const wanted = switchedOn(site, videos);
  if (wanted.length > 0 && !site.media) {
    slips.push({ ...at(siteFile, 'media'), message: 'A video is switched on, so the site needs the address where the videos are stored.' });
  }
  for (const video of wanted) {
    const add = (setting: keyof typeof video, message: string) => slips.push({ ...at(videosFile, videos.indexOf(video), setting), message });
    if (video.seconds === null) add('seconds', 'Fill in how many seconds the video lasts.');
    for (const setting of ['poster', 'captions'] as const) {
      if (names.includes(video[setting])) continue;
      const others = names.length > 0 ? `The files there are: ${names.join(', ')}.` : 'Nothing is there yet.';
      add(setting, `There is no file with this name in ${folder}. ${others}`);
    }
    if (video.seconds !== null && names.includes(video.captions)) {
      const { end } = readCaptions(read(`${folder}/${video.captions}`).toString());
      if (end >= video.seconds + 1) add('captions', `The last captions leave after ${Math.round(end)} seconds, but the video lasts ${video.seconds}.`);
    }
  }
  return slips;
}

export const describeSlips = (slips: Slip[]) =>
  [
    'The videos can’t go online yet:',
    ...slips.map(({ file, line, setting, message }) => `  ${[file, line && `line ${line}`, setting].filter(Boolean).join(', ')}: ${message}`),
  ].join('\n');

async function fileSlip(name: string, data: Buffer): Promise<{ line?: number; message: string } | null> {
  const type = extname(name).toLowerCase();
  if (['.mp4', '.mov', '.m4v', '.webm', '.mkv', '.avi'].includes(type)) {
    return { message: 'The video itself belongs in Cloudflare, not here. The runbook says how to put it there.' };
  }
  if (!['.vtt', '.jpg', '.jpeg', '.png', '.avif'].includes(type)) {
    return { message: 'This kind of file isn’t used here. Pictures end in .jpg, .png or .avif, and captions in .vtt.' };
  }
  if (!/^[a-z0-9-]+\.[a-z]+$/.test(name)) {
    return { message: 'Give the file a name with only small letters, digits and dashes, like seat-fee-v1.jpg.' };
  }
  return type === '.vtt' ? readCaptions(data.toString()).slip : pictureSlip(data);
}

async function pictureSlip(data: Buffer): Promise<{ message: string } | null> {
  // Phones save some pictures on their side, with a note on how to turn them. "autoOrient" is the size after that.
  const size = await sharp(data).metadata().then(({ autoOrient }) => autoOrient, () => null);
  if (!size) return { message: 'This can’t be read as a picture.' };
  const { width, height } = size;
  const thisOne = `This one is ${width} × ${height}.`;
  if (Math.abs(width / height - 4 / 5) > 0.01) return { message: `The picture should be 4 wide to 5 high, like 1080 × 1350. ${thisOne}` };
  return width < 720 ? { message: `The picture should be at least 720 wide. ${thisOne}` } : null;
}
