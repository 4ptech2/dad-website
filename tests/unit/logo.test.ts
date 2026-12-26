import { existsSync, readFileSync } from 'node:fs';
import sharp from 'sharp';
import { expect, test } from 'vitest';

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));

test('the icon in a browser tab is the one that belongs to the logo', () => {
  expect(read('public/icon.svg').toString()).toBe(read('docs/logo/icon-tab.svg').toString());
});

test('the icon on a phone fills its square, because phones round the corners themselves', async () => {
  const icon = sharp(read('public/apple-touch-icon.png'));
  expect(await icon.metadata()).toMatchObject({ width: 180, height: 180 });
  const [red, green, blue, alpha = 255] = await icon.ensureAlpha().raw().toBuffer();
  expect([red, green, blue, alpha]).toEqual([20, 17, 14, 255]);
});

test.each(['tall', 'wide'])('the %s logo is there for a printer, large and without a background', async (shape) => {
  expect(existsSync(new URL(`../../docs/logo/logo-${shape}.svg`, import.meta.url))).toBe(true);
  for (const colour of ['brass', 'dark-green', 'black', 'white']) {
    const picture = sharp(read(`docs/logo/logo-${shape}-${colour}.png`));
    expect(await picture.metadata()).toMatchObject({ width: 3000, hasAlpha: true });
    const [, , , corner] = await picture.ensureAlpha().raw().toBuffer();
    expect(corner, colour).toBe(0);
  }
});

test('the fonts travel with their licences', () => {
  for (const font of ['m9-display', 'anek-m9-text']) expect(read(`public/fonts/${font}-OFL.txt`).toString()).toContain('SIL OPEN FONT LICENSE');
});

test('nothing in the styles is too new for Chrome 109 and Firefox 115', () => {
  const css = ['base', 'fields', 'tokens'].map((name) => read(`src/styles/${name}.css`).toString());
  expect(css.join('\n')).not.toMatch(/color-mix|:has\(|@container|\dcq[iw]/);
});
