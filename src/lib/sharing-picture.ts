// What WhatsApp and other apps show beside a shared link: section 14 of the brief. It is drawn while the
// site is built, so its words always match site.yaml.
import { existsSync, readFileSync } from 'node:fs';
import sharp from 'sharp';
import { fingerprint } from './fingerprint.ts';
import type { SharingWords } from './search.ts';

const [width, height] = [1200, 630];
/** Some apps cut the picture to a square, so everything stays inside the middle one. */
const widest = 560;

type Style = { size: number; colour: string };

/** The picture, and a name for its file. */
export async function drawSharingPicture({ name, line }: SharingWords, font = 'src/assets/m9-display.ttf') {
  const tokens = readFileSync('src/styles/tokens.css', 'utf8');
  const [green, text, brass] = ['green', 'text', 'brass'].map(
    (token) => tokens.match(new RegExp(`--${token}: (#[0-9a-f]{6})`))![1]!,
  ) as [string, string, string];

  const draw = (lines: string[], { size, colour }: Style, family = 'M9 Display') => {
    const words = lines.join('\n').replace(/&/g, '&amp;').replace(/</g, '&lt;');
    return sharp({ text: { text: `<span foreground="${colour}">${words}</span>`, font: `${family} ${size}`, fontfile: font, dpi: 72, rgba: true, align: 'centre' } })
      .png()
      .toBuffer({ resolveWithObject: true });
  };

  // When a font is missing, others take its place without a word.
  const sample: Style = { size: 60, colour: text };
  const [ours, other] = existsSync(font) ? await Promise.all([draw(name, sample), draw(name, sample, 'No such font')]) : [];
  if (!ours || ours.info.width === other?.info.width) throw new Error(`The font for the sharing picture could not be used: ${font}`);

  /** Words in the middle, with their own middle this far down, and smaller if they would be too wide. */
  const place = async (line: string, down: number, style: Style) => {
    let { data, info } = await draw([line], style);
    if (info.width > widest) ({ data, info } = await draw([line], { ...style, size: Math.floor((style.size * widest) / info.width) }));
    return { input: data, left: Math.round((width - info.width) / 2), top: Math.round(down - info.height / 2) };
  };

  const spade = readFileSync('src/assets/spade.svg', 'utf8').replace('<svg ', '<svg width="300" height="300" ').replaceAll('currentColor', brass);
  const lines = `
    <svg width="${width}" height="${height}">
      <path d="M0 16H${width}M0 ${height - 16}H${width}" stroke="${brass}" stroke-width="2"/>
      <path d="M0 24H${width}M0 ${height - 24}H${width}" stroke="${brass}" stroke-opacity="0.45"/>
    </svg>`;
  const picture = await sharp({ create: { width, height, channels: 3, background: green } })
    .composite([
      { input: Buffer.from(lines) },
      { input: Buffer.from(spade), left: (width - 300) / 2, top: line ? 62 : 92 },
      await place(name.join(' '), line ? 435 : 465, { size: 76, colour: text }),
      ...(line ? [await place(line, 525, { size: 40, colour: brass })] : []),
    ])
    .removeAlpha()
    .png({ compressionLevel: 9 })
    .toBuffer();
  return { picture, file: `sharing-${fingerprint(picture)}.png` };
}
