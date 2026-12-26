import sharp from 'sharp';
import { expect, test } from 'vitest';
import { drawSharingPicture } from '../../src/lib/sharing-picture.ts';

const words = { name: ['Meridian', 'Nine'], line: 'Opening April–May 2027' };

test('its file name changes with its words, so apps never show an old one', async () => {
  const [first, again, later] = await Promise.all([words, words, { ...words, line: 'Opening June 2027' }].map((each) => drawSharingPicture(each)));
  expect(first!.file).toMatch(/^sharing-[0-9a-f]{8}\.png$/);
  expect(again!.file).toBe(first!.file);
  expect(later!.file).not.toBe(first!.file);
});

test('it stops rather than use some other font', async () => {
  await expect(drawSharingPicture(words, 'src/assets/no-such-font.ttf')).rejects.toThrow('The font for the sharing picture could not be used: src/assets/no-such-font.ttf');
});

// The two lines of brass at the top and bottom run on to the edges.
test('longer words still fit in the middle', async () => {
  const { picture } = await drawSharingPicture({ ...words, line: 'Opening in the second half of October 2027' });
  const left = await sharp(await sharp(picture).extract({ left: 0, top: 26, width: 285, height: 578 }).toBuffer()).stats();
  expect(left.channels.map(({ min, max }) => max - min)).toEqual([0, 0, 0]);
});
