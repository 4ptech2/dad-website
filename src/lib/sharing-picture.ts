// What WhatsApp and other apps show beside a shared link: section 14 of the brief. It is drawn while the
// site is built, so its words always match site.yaml.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import sharp from 'sharp';
import { dialSegments } from './dial.ts';
import type { SharingWords } from './search.ts';

const [width, height] = [1200, 630];
/** The dial is drawn in a square of 300 and fills the middle. An app that shows a square cuts off only empty sides. */
const scale = 1.96;
const x = (inDial: number) => width / 2 + (inDial - 150) * scale;
const y = (inDial: number) => height / 2 + (inDial - 150) * scale + 4;

type Style = { size: number; colour: string; atMost?: number };

/** The picture, and a file name that changes with it. Apps keep a picture for as long as its address stays the same. */
export async function drawSharingPicture({ name, line }: SharingWords, font = 'src/assets/anek-m9-wide.ttf') {
  const tokens = readFileSync('src/styles/tokens.css', 'utf8');
  const [plum, seam, bone, mist, lamp] = ['plum', 'seam', 'bone', 'mist', 'lamp'].map(
    (token) => tokens.match(new RegExp(`--${token}: (#[0-9a-f]{6})`))![1]!,
  ) as [string, string, string, string, string];

  const draw = (lines: string[], { size, colour }: Style, family = 'Anek M9 Wide') => {
    const text = lines.join('\n').replace(/&/g, '&amp;').replace(/</g, '&lt;');
    return sharp({ text: { text: `<span foreground="${colour}">${text}</span>`, font: `${family} ${size}`, fontfile: font, dpi: 72, rgba: true, align: 'centre' } })
      .png()
      .toBuffer({ resolveWithObject: true });
  };

  // When a font is missing, others take its place without a word.
  const sample: Style = { size: 60, colour: bone };
  const [ours, other] = existsSync(font) ? await Promise.all([draw(name, sample), draw(name, sample, 'No such font')]) : [];
  if (!ours || ours.info.width === other?.info.width) throw new Error(`The font for the sharing picture could not be used: ${font}`);

  /** Words with their middle at this place in the dial, smaller if they would be too wide. */
  const place = async (lines: string[], dialX: number, dialY: number, style: Style) => {
    let { data, info } = await draw(lines, style);
    if (style.atMost && info.width > style.atMost) {
      ({ data, info } = await draw(lines, { ...style, size: Math.floor((style.size * style.atMost) / info.width) }));
    }
    return { input: data, left: Math.round(x(dialX) - info.width / 2), top: Math.round(y(dialY) - info.height / 2) };
  };

  const dial = `
    <svg width="${width}" height="${height}">
      <g transform="translate(${x(0)} ${y(0)}) scale(${scale})" fill="none">
        <path d="M32 150A118 118 0 0 1 150 32" stroke="${seam}" stroke-width="2" stroke-linecap="round" stroke-dasharray="0.1 8"/>
        ${dialSegments().map((d, i, { length }) => `<path d="${d}" stroke="${lamp}" stroke-width="24" opacity="${0.42 + (0.58 * i) / (length - 1)}"/>`).join('')}
      </g>
    </svg>`;
  const picture = await sharp({ create: { width, height, channels: 3, background: plum } })
    .composite([
      { input: Buffer.from(dial) },
      await place(['12'], 150, 6, { size: 27, colour: mist }),
      await place(['9'], 8, 150, { size: 27, colour: mist }),
      await place(name, 150, 130, { size: 78, colour: bone, atMost: 330 }),
      ...(line ? [await place(inTwo(line), 150, 201, { size: 34, colour: bone, atMost: 300 })] : []),
    ])
    .removeAlpha()
    .png({ compressionLevel: 9 })
    .toBuffer();
  return { picture, file: `sharing-${createHash('sha256').update(picture).digest('hex').slice(0, 8)}.png` };
}

/** Words on two lines of about the same length. */
function inTwo(line: string): string[] {
  const words = line.split(' ');
  const ways = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]);
  const longest = (lines: string[]) => Math.max(...lines.map(({ length }) => length));
  return ways.sort((a, b) => longest(a) - longest(b))[0] ?? [line];
}
