import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, test } from 'vitest';
import { videoProblems } from '../../scripts/check-media.mjs';
import { runScript } from '../support/run-script.ts';
import { settings } from '../support/settings.ts';
import { clip, videosYaml } from '../support/videos.ts';

let server: Server | undefined;
afterEach(() => new Promise((done) => (server ? server.close(done) : done(undefined))));

/** Stores a file the way Cloudflare does, unless told otherwise, and returns its address. */
async function store(file: Buffer, { status = 0, type = 'video/mp4', pieces = true } = {}) {
  server = createServer((request, response) => {
    if (status) return void response.writeHead(status).end();
    const [, from, to] = request.headers.range?.match(/^bytes=(\d+)-(\d+)$/) ?? [];
    if (!pieces || !from) return void response.writeHead(200, { 'content-type': type }).end(file);
    const piece = file.subarray(Number(from), Number(to) + 1);
    response.writeHead(206, { 'content-type': type, 'content-range': `bytes ${from}-${Number(from) + piece.length - 1}/${file.length}` }).end(piece);
  });
  await new Promise<void>((ready) => server?.listen(0, '127.0.0.1', ready));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}/made-up-1-v1.mp4`;
}

/** The clip with a few bytes changed. "after" is the name of a part, and "skip" how far behind that name to write. */
function changed(...changes: { after: string; skip?: number; write: number[] | string; last?: boolean }[]) {
  const file = Buffer.from(clip);
  for (const { after, skip = 0, write, last } of changes) {
    const at = (last ? file.lastIndexOf(after) : file.indexOf(after)) + after.length + skip;
    if (typeof write === 'string') file.write(write, at, 'latin1');
    else for (const [i, value] of write.entries()) file.writeInt32BE(value, at + i * 4);
  }
  return file;
}
/** The clip is tiny. This makes it say another size, and turns it the way phones do. */
const sized = (width: number, height: number, turned = false) =>
  changed({ after: 'tkhd', skip: 40, write: [...(turned ? [0, 65536, 0, -65536, 0, 0] : [65536, 0, 0, 0, 65536, 0]), 0, 0, 2 ** 30, width * 65536, height * 65536] });
const good = sized(720, 900);
const instead = (name: string, other: string, file = good) => Buffer.from(file.toString('latin1').replaceAll(name, other), 'latin1');

const look = async (file: Buffer, options?: Parameters<typeof store>[1], seconds = 2) => videoProblems(await store(file, options), seconds);

test('a video that every phone can play is fine', async () => {
  expect(await look(good)).toEqual([]);
  expect(await look(sized(1080, 1350))).toEqual([]);
});

test('so is one that was filmed on its side and turned', async () => {
  expect(await look(sized(900, 720, true))).toEqual([]);
});

describe('says what is wrong, and what to do', () => {
  test.each([
    ['HEVC, as iPhones often make', instead('avc1', 'hvc1'), 'The picture is saved as HEVC, which many Android phones can’t play. Save the video again as H.264.'],
    ['another kind of picture', instead('avc1', 'av01'), 'The picture is saved as “av01”. Save the video again as H.264, which every phone can play.'],
    ['another kind of sound', instead('mp4a', 'Opus'), 'The sound is saved as “Opus”. Save the video again with AAC sound, which every phone can play.'],
    ['no sound', changed({ after: 'tkhd', skip: 40, write: [65536, 0, 0, 0, 65536, 0, 0, 0, 2 ** 30, 720 * 65536, 900 * 65536] }, { after: '', skip: clip.lastIndexOf('trak'), write: 'free' }), 'The video has no sound.'],
    ['a phone’s full height', sized(1080, 1920), 'The video should be 4 wide to 5 high, like 720 × 900. This one is 1080 × 1920.'],
    ['lying on its side', sized(720, 900, true), 'The video should be 4 wide to 5 high, like 720 × 900. This one is 900 × 720.'],
    ['too small', sized(480, 600), 'The video should be at least 720 wide. This one is 480 × 600.'],
    ['made for streaming, as some screen recorders do', changed({ after: 'tkhd', skip: 40, write: [65536, 0, 0, 0, 65536, 0, 0, 0, 2 ** 30, 720 * 65536, 900 * 65536] }, { after: 'mvhd', skip: 16, write: [0] }), 'The file is made of many small parts, for streaming. Save the video again as a normal MP4.'],
    ['not a video at all', Buffer.from('Hello, this is only text.'), 'This is not an MP4 video, whatever its name says.'],
    ['a file that was cut off', good.subarray(0, 900), 'This is not an MP4 video, whatever its name says.'],
  ])('%s', async (_, file, message) => {
    expect(await look(file)).toEqual([{ level: 'error', message }]);
  });

  test('a file of more than 10 MB', async () => {
    expect(await look(Buffer.concat([good, Buffer.alloc(12 * 1024 * 1024 - good.length)]))).toEqual([
      { level: 'error', message: 'The file is 12 MB, and 10 MB is the most that is fair to people on a phone. Save the video 720 wide, or with a lower quality.' },
    ]);
  });

  test('a file whose index is at the end, so that it starts late', async () => {
    const index = good.subarray(32, 1652);
    const late = Buffer.concat([good.subarray(0, 32), good.subarray(1652), index]);
    expect(late).toHaveLength(good.length);
    expect(await look(late)).toEqual([
      { level: 'error', message: 'The video starts late, because phones need the end of this file first. Save it again for the web. Some apps call that “fast start” or “web optimised”.' },
    ]);
  });

  test('another length than videos.yaml says', async () => {
    expect(await look(good, {}, 52)).toEqual([{ level: 'error', message: 'The video lasts 2 seconds, but videos.yaml says 52.' }]);
    expect(await look(good, {}, 3)).toEqual([]);
  });

  test('several things at once', async () => {
    expect(await look(instead('avc1', 'hvc1', sized(1080, 1920)), {}, 52)).toHaveLength(3);
  });
});

describe('the place where it is stored', () => {
  test('has no such file', async () => {
    expect(await look(good, { status: 404 })).toEqual([{ level: 'error', message: 'There is no file with this name in Cloudflare. Upload it, with exactly this name.' }]);
  });

  test('gives something else, or doesn’t say that it is a video', async () => {
    expect(await look(good, { type: 'application/octet-stream' })).toEqual([
      { level: 'error', message: 'Cloudflare gives this file as “application/octet-stream”, not as “video/mp4”. Upload it again in the dashboard.' },
    ]);
  });

  test('can’t give a video in pieces, which iPhones ask for', async () => {
    expect(await look(good, { pieces: false })).toEqual([
      { level: 'error', message: 'iPhones ask for a video in pieces, and this address only gives the whole file. Is it stored in Cloudflare’s R2?' },
    ]);
  });

  test('can’t be reached', async () => {
    const address = await store(good);
    await new Promise((done) => server?.close(done));
    server = undefined;
    expect(await videoProblems(address, 2, { pauseSeconds: 0.01 })).toEqual([{ level: 'error', message: 'This address can’t be reached (ECONNREFUSED).' }]);
  });

  // Cloudflare may refuse a computer it doesn't trust, and still show the video to everyone else.
  test.each([403, 429, 503])('answers only this check with %i, which stops nothing', async (status) => {
    expect(await look(good, { status })).toEqual([
      { level: 'warning', message: `Cloudflare answered this check with status ${status}, so the file was not looked at. Open this address on a phone to see whether it plays.` },
    ]);
  });
});

describe('the command', () => {
  // Nobody answers there, so that no test needs the internet.
  const nowhere = 'https://127.0.0.1';
  const run = (site: Record<string, unknown>, video = {}, environment = {}) =>
    runScript('check-media.mjs', { 'src/content/site.yaml': settings({ media: nowhere, ...site }), 'src/content/videos.yaml': videosYaml([video]) }, environment);

  test('names the video and its line, and fails', () => {
    const { status, stderr, stdout } = run({}, {}, { GITHUB_ACTIONS: 'true' });
    expect(status).toBe(1);
    expect(stderr).toBe('The videos can’t go online yet:\n  https://127.0.0.1/made-up-1-v1.mp4: This address can’t be reached (ECONNREFUSED).\n');
    const line = videosYaml([{}]).split('\n').findIndex((each) => each.includes('"file"')) + 1;
    expect(stdout).toBe(`::error file=src/content/videos.yaml,line=${line},title=Videos::https://127.0.0.1/made-up-1-v1.mp4: This address can’t be reached (ECONNREFUSED).\n`);
  });

  test.each([
    ['nothing is switched on', {}, { show: false }],
    ['videos are switched off for the whole site', { 'features.videos': false }, {}],
    ['the site is paused, because nothing may hold that up', { mode: 'paused' }, {}],
  ])('asks for nothing when %s', (_, site, video) => {
    const { status, stdout, stderr } = run(site, video);
    expect(stderr).toBe('');
    expect(stdout).toBe('There is no video to look at.\n');
    expect(status).toBe(0);
  });
});
