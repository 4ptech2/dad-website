// Made-up videos for the tests. Real ones never go in Git: see section 10 of the brief.
import { gunzipSync } from 'node:zlib';
import sharp from 'sharp';
import type { VideoWords } from '../../src/lib/read-words.ts';
import type { Changes } from './build.ts';

/** An address that the made-up videos seem to come from. */
export const mediaAddress = 'https://media.example.com';

/** Two seconds of a plain square and a hum: H.264 and AAC, 72 × 90. Small enough to keep here as text. */
export const clip = gunzipSync(
  Buffer.from(
    `
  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
    `,
    'base64',
  ),
);

/** A still picture, 1080 × 1350 unless a test asks for something else. */
export const still = (width = 1080, height = 1350, type: 'jpeg' | 'png' | 'avif' = 'jpeg') =>
  sharp({ create: { width, height, channels: 3, background: '#4a3a5e', noise: { type: 'gaussian', mean: 90, sigma: 12 } } })
    // AVIF takes seconds to make at its usual effort.
    .toFormat(type, type === 'avif' ? { effort: 0 } : {})
    .toBuffer();

export const captions = `WEBVTT

00:00.000 --> 00:01.000
You pay for time at the table.

00:01.000 --> 00:02.000
Nothing comes out of the pot.
`;

/** Anything left out is filled in to work with the clip above. */
export type MadeUpVideo = Partial<VideoWords[number]>;

/** videos.yaml with these videos. */
export const videosYaml = (videos: MadeUpVideo[]) =>
  JSON.stringify(
    videos.map((video, i) => {
      const id = video.id ?? `made-up-${i + 1}`;
      return { id, title: `Made-up video ${i + 1}`, file: `${id}-v1.mp4`, poster: `${id}-v1.jpg`, captions: `${id}-v1.vtt`, seconds: 2, show: 'video', ...video };
    }),
    null,
    2,
  );

/** Those videos with a picture and captions each, as files to put in a copy of the project. */
export async function withVideos(videos: MadeUpVideo[]): Promise<Changes> {
  const list = videosYaml(videos);
  const picture = await still();
  const files = (JSON.parse(list) as VideoWords).flatMap(({ poster, captions: words }): [string, string | Buffer][] => [[poster, picture], [words, captions]]);
  return { 'src/content/videos.yaml': list, ...Object.fromEntries(files.map(([name, content]) => [`src/content/videos/${name}`, content])) };
}
