import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, test } from 'vitest';
import { runScript } from '../support/run-script.ts';
import { readyForWaitlist, settings } from '../support/settings.ts';
import { captions, clip, type MadeUpVideo, mediaAddress, still, videosYaml } from '../support/videos.ts';

const folder = 'src/content/videos';
let picture: Buffer;
beforeAll(async () => {
  picture = await still();
});

type Files = Record<string, string | Buffer | null>;

/** One made-up video with everything it needs, then the changes a test is about. A file set to null is not there. */
function check(video: MadeUpVideo = {}, files: Files = {}, site: Record<string, unknown> = {}, environment = {}) {
  const all: Files = { 'made-up-1-v1.jpg': picture, 'made-up-1-v1.vtt': captions, ...files };
  const present = Object.entries(all).flatMap(([name, data]) => (data === null ? [] : [[`${folder}/${name}`, data] as const]));
  return runScript(
    'check-videos.mjs',
    { 'src/content/site.yaml': settings({ media: mediaAddress, ...site }), 'src/content/videos.yaml': videosYaml([video]), ...Object.fromEntries(present) },
    environment,
  );
}

test('the real videos and their files pass', () => {
  const real = new URL('../../src/content/', import.meta.url);
  const files = readdirSync(new URL('videos/', real)).map((name) => [`${folder}/${name}`, readFileSync(new URL(`videos/${name}`, real))] as const);
  const { status, stderr } = runScript('check-videos.mjs', {
    'src/content/site.yaml': settings({ media: mediaAddress }),
    'src/content/videos.yaml': readFileSync(new URL('videos.yaml', real)),
    ...Object.fromEntries(files),
  });
  expect(stderr).toBe('');
  expect(status).toBe(0);
});

test('no video is kept in Git, where it would stay for ever', () => {
  const files = execFileSync('git', ['ls-files'], { cwd: new URL('../../', import.meta.url), encoding: 'utf8' }).split('\n');
  expect(files).toContain('src/content/videos.yaml');
  expect(files.filter((file) => /\.(mp4|mov|m4v|webm|mkv|avi)$/i.test(file))).toEqual([]);
});

test('a video with everything it needs passes', () => {
  const { status, stdout, stderr } = check();
  expect(stderr).toBe('');
  expect(stdout).toBe('1 video is switched on, and its picture and captions are fine.\n');
  expect(status).toBe(0);
});

test('a video that is switched off needs nothing', () => {
  const { status, stdout } = check({ show: 'nothing', seconds: null }, { 'made-up-1-v1.jpg': null, 'made-up-1-v1.vtt': null });
  expect(stdout).toBe('No video is switched on.\n');
  expect(status).toBe(0);
  expect(check({ seconds: null }, { 'made-up-1-v1.jpg': null }, { 'features.videos': false }).status).toBe(0);
});

describe('the place of a video that isn’t ready', () => {
  const place = { id: 'seat-fee', title: 'How the seat fee works', show: 'place', seconds: null } as const;
  const noFiles = { 'made-up-1-v1.jpg': null, 'made-up-1-v1.vtt': null };

  test('needs no files, no length and no address for videos', () => {
    const { status, stdout, stderr } = check(place, noFiles, { media: null });
    expect([status, stdout, stderr]).toEqual([0, 'No video is switched on.\n', '']);
  });

  test('is named when the public would see it, but holds nothing up', () => {
    const said = 'The public will see an empty place for “How the seat fee works”. To hide it until the video is ready, set its “show” to nothing.';
    const { status, stdout } = check(place, noFiles, readyForWaitlist, { GITHUB_ACTIONS: 'true' });
    expect(status).toBe(0);
    expect(stdout).toContain(`\n${said}\n`);
    expect(stdout).toContain('::warning file=src/content/videos.yaml,title=Videos::The public will see');
    expect(check({ ...place, show: 'nothing' }, noFiles, readyForWaitlist).stdout).not.toContain('empty place');
    expect(check(place, noFiles, { ...readyForWaitlist, 'features.videos': false }).stdout).not.toContain('empty place');
  });

  test('needs a drawn picture', () => {
    const { status, stderr } = check({ show: 'place' });
    expect(status).toBe(1);
    expect(stderr).toMatch(/videos\.yaml, line \d+, 1\.show: No picture is drawn for the place of this video, so “show” can only be nothing or video\./);
  });
});

describe('a video that is switched on can’t go online', () => {
  /** What is said about it, without the heading. */
  const said = (...given: Parameters<typeof check>) => {
    const { status, stderr } = check(...given);
    expect(status).toBe(1);
    const [heading, ...lines] = stderr.trimEnd().split('\n');
    expect(heading).toBe('The videos can’t go online yet:');
    return lines.map((line) => line.trim());
  };
  const line = (setting: string) => videosYaml([{}]).split('\n').findIndex((each) => each.includes(`"${setting}"`)) + 1;
  const inList = (setting: string) => `src/content/videos.yaml, line ${line(setting)}, 1.${setting}:`;

  test('without the address where the videos are stored', () => {
    const at = settings({ media: null }).split('\n').findIndex((each) => each.startsWith('media:')) + 1;
    expect(said({}, {}, { media: null })).toEqual([
      `src/content/site.yaml, line ${at}, media: A video is switched on, so the site needs the address where the videos are stored.`,
    ]);
  });

  test('without its length', () => {
    expect(said({ seconds: null })).toEqual([`${inList('seconds')} Fill in how many seconds the video lasts.`]);
  });

  test('without its picture or captions', () => {
    expect(said({}, { 'made-up-1-v1.jpg': null })).toEqual([
      `${inList('poster')} There is no file with this name in ${folder}. The files there are: made-up-1-v1.vtt.`,
    ]);
    expect(said({}, { 'made-up-1-v1.jpg': null, 'made-up-1-v1.vtt': null })).toEqual([
      `${inList('poster')} There is no file with this name in ${folder}. Nothing is there yet.`,
      `${inList('captions')} There is no file with this name in ${folder}. Nothing is there yet.`,
    ]);
  });

  test('with captions that go on after the video has ended', () => {
    const late = 'WEBVTT\n\n00:04.000 --> 00:09.000\nHello\n';
    expect(said({ seconds: 8 }, { 'made-up-1-v1.vtt': late })).toEqual([
      `${inList('captions')} The last captions leave after 9 seconds, but the video lasts 8.`,
    ]);
    // Editors round a little differently.
    expect(check({ seconds: 8 }, { 'made-up-1-v1.vtt': late.replace('09.000', '08.900') }).status).toBe(0);
  });
});

describe('a file in the folder is looked at as soon as it is there, before its video is switched on', () => {
  const said = (files: Files) => {
    const { status, stderr } = check({ show: 'nothing' }, files);
    expect(status).toBe(1);
    return stderr.trimEnd().split('\n').slice(1).map((line) => line.trim());
  };

  test('a picture has to be upright and large enough', async () => {
    expect(said({ 'a.jpg': await still(1350, 1080) })).toEqual([`${folder}/a.jpg: The picture should be 4 wide to 5 high, like 1080 × 1350. This one is 1350 × 1080.`]);
    expect(said({ 'a.png': await still(1080, 1920, 'png') })).toEqual([`${folder}/a.png: The picture should be 4 wide to 5 high, like 1080 × 1350. This one is 1080 × 1920.`]);
    expect(said({ 'a.avif': await still(360, 450, 'avif') })).toEqual([`${folder}/a.avif: The picture should be at least 720 wide. This one is 360 × 450.`]);
    expect(said({ 'a.jpg': 'not a picture' })).toEqual([`${folder}/a.jpg: This can’t be read as a picture.`]);
  });

  test('a rounded size is fine', async () => {
    expect(check({ show: 'nothing' }, { 'a.avif': await still(720, 901, 'avif') }).status).toBe(0);
  });

  test('captions with a slip name the line', () => {
    expect(said({ 'a.vtt': 'WEBVTT\n\n00:01,000 --> 00:02,000\nHello\n' })).toEqual([
      `${folder}/a.vtt, line 3: Write the times like 00:01.500 --> 00:04.000, with a dot before the last three digits.`,
    ]);
  });

  test('a video belongs in Cloudflare, not here', () => {
    const problem = 'The video itself belongs in Cloudflare, not here. The runbook says how to put it there.';
    expect(said({ 'made-up-1-v1.mp4': clip })).toEqual([`${folder}/made-up-1-v1.mp4: ${problem}`]);
    expect(said({ 'IMG_0001.MOV': clip })).toEqual([`${folder}/IMG_0001.MOV: ${problem}`]);
  });

  test('a name that could not be used, or a kind of file that has no use', () => {
    expect(said({ 'Seat fee.jpg': picture })).toEqual([`${folder}/Seat fee.jpg: Give the file a name with only small letters, digits and dashes, like seat-fee-v1.jpg.`]);
    expect(said({ 'a.srt': '1' })).toEqual([`${folder}/a.srt: This kind of file isn’t used here. Pictures end in .jpg, .png or .avif, and captions in .vtt.`]);
  });
});

test('on GitHub, each problem shows beside its line', () => {
  const { stdout } = check({ seconds: null }, { 'a.jpg': 'not a picture' }, {}, { GITHUB_ACTIONS: 'true' });
  expect(stdout).toContain(`::error file=${folder}/a.jpg,title=Videos::This can’t be read as a picture.`);
  expect(stdout).toMatch(/::error file=src\/content\/videos\.yaml,line=\d+,title=Videos::Fill in how many seconds the video lasts\./);
});

test('nothing here ever holds up a pause', () => {
  const { status, stderr } = check({ seconds: null }, { 'a.jpg': 'not a picture' }, { mode: 'paused' });
  expect(stderr).toContain('Fill in how many seconds');
  expect(status).toBe(0);
});

test('a slip in the list itself is left to the check of the words, which explains it', () => {
  const { status, stderr } = runScript('check-videos.mjs', { 'src/content/site.yaml': settings(), 'src/content/videos.yaml': '- id: One two\n' });
  expect(status).toBe(1);
  expect(stderr).toContain('src/content/videos.yaml needs fixing before the site can be built:');
});
