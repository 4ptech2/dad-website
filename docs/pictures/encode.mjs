// Writes one drawn picture into src/assets, in the sizes and formats that the site uses:
//   node docs/pictures/encode.mjs hero-tall ~/pictures/hero_tall.png
import { stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const widths = { 'hero-tall': [780, 1170], 'hero-wide': [1200, 1800], club: [1200, 1800], 'video-fee': [720, 1080], 'video-visit': [720, 1080], sign: [800, 1200] };
const [name, png] = process.argv.slice(2);
const [small, large] = widths[name] ?? [];
if (!small || !png) throw new Error(`Give one of these names, and the picture: ${Object.keys(widths).join(', ')}`);

const save = async (width, type, options) => {
  const file = fileURLToPath(new URL(`../../src/assets/${name}-${width}.${type}`, import.meta.url));
  await sharp(png).resize(width).toFormat(type, options).toFile(file);
  console.log(`${file}: ${(await stat(file)).size} bytes`);
};
await save(small, 'avif', { quality: 52, effort: 7 });
await save(large, 'avif', { quality: 48, effort: 7 });
await save(small, 'webp', { quality: 66, effort: 6 }); // for browsers without AVIF
