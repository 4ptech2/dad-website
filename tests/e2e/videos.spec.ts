import { expect, type Page, test } from '@playwright/test';
import { address } from '../support/versions.ts';
import { clip, mediaAddress } from '../support/videos.ts';

test.use({ viewport: { width: 360, height: 640 } });

const videos = (page: Page) => page.locator('#videos video');
const watch = (page: Page) => page.getByRole('button', { name: 'Watch: ' });
const bar = (page: Page) => page.getByTestId('bar');

/** Stands in for the place where the videos are stored, and lists everything the page asks for. */
async function open(page: Page) {
  const asked: string[] = [];
  const storage = { works: true };
  page.on('request', (request) => asked.push(request.url()));
  await page.route(({ hostname }) => hostname !== 'localhost', (route) => route.abort());
  await page.route(`${mediaAddress}/**`, (route) => (storage.works ? route.fulfill({ contentType: 'video/mp4', body: clip }) : route.abort()));
  await page.goto(address('open'), { waitUntil: 'networkidle' });
  return { storage, asked: (part: string) => asked.filter((url) => url.includes(part)) };
}

/** What a video is doing now. */
const state = (page: Page, which = 0) =>
  videos(page).nth(which).evaluate((video: HTMLVideoElement) => ({
    playing: !video.paused,
    sound: !video.muted && video.volume === 1,
    captions: video.textTracks[0]?.mode === 'showing',
    controls: video.controls,
  }));

const atRest = { playing: false, sound: true, captions: false, controls: false };
const playing = { playing: true, sound: true, captions: true, controls: true };

test('nothing but the still pictures loads before a tap, and those only when they are near (T25)', async ({ page }) => {
  const { asked } = await open(page);
  expect(asked('made-up')).toEqual([]);

  await videos(page).last().scrollIntoViewIfNeeded();
  await expect.poll(() => asked('made-up')).toEqual([expect.stringContaining('/made-up-1-v1.'), expect.stringContaining('/made-up-2-v1.')]);
  await page.waitForTimeout(300);
  expect(asked('made-up').every((url) => url.endsWith('.avif'))).toBe(true);
  expect(await state(page)).toEqual(atRest);
});

test('a tap anywhere on the picture plays it where it is, with sound, captions and the normal controls (T25)', async ({ page }) => {
  const { asked } = await open(page);
  await watch(page).first().click({ position: { x: 20, y: 20 } });
  await expect.poll(() => state(page)).toEqual(playing);
  await expect(watch(page)).toHaveCount(1); // the other one
  expect(asked('made-up-1-v1.mp4')[0]).toBe(`${mediaAddress}/made-up-1-v1.mp4`);
  expect(asked('made-up-2-v1.mp4')).toEqual([]);

  const words = () => videos(page).first().evaluate((video: HTMLVideoElement) => Array.from(video.textTracks[0]?.activeCues ?? [], (cue) => (cue as VTTCue).text));
  await expect.poll(words).toEqual(['You pay for time at the table.']);
  await expect.poll(words).toEqual(['Nothing comes out of the pot.']);
});

test('pictures have square corners, and the mark on a video has the corners of our buttons', async ({ page }) => {
  await open(page);
  const pictures = page.locator('img, video');
  const corners = await pictures.evaluateAll((all) => all.map((picture) => getComputedStyle(picture).borderRadius));
  expect(corners).toEqual(['0px', '0px', '0px', '0px']); // the hero, the room and two videos
  await expect(watch(page).first().locator('rect')).toHaveAttribute('rx', '4');
});

test('the keyboard starts and stops it', async ({ page }) => {
  await open(page);
  const button = page.getByRole('button', { name: 'Watch: Made-up video 1', exact: true });
  await page.locator('#waitlist button').focus();
  await expect(async () => {
    await page.keyboard.press('Tab');
    await expect(button).toBeFocused({ timeout: 100 });
  }).toPass();
  await page.keyboard.press('Enter');
  await expect.poll(() => state(page)).toEqual(playing);
  await expect(videos(page).first()).toBeFocused();
  await expect(videos(page).first()).toHaveCSS('outline-color', 'rgb(243, 190, 133)');
  await page.keyboard.press('Space');
  await expect.poll(async () => (await state(page)).playing).toBe(false);
});

test('someone who switches the captions off isn’t given them again', async ({ page }) => {
  await open(page);
  await watch(page).first().click();
  await expect.poll(() => state(page)).toEqual(playing);
  await videos(page).first().evaluate((video: HTMLVideoElement) => {
    video.textTracks[0]!.mode = 'disabled';
    video.pause();
    return video.play();
  });
  expect(await state(page)).toEqual({ ...playing, captions: false });
});

test('only one plays at a time', async ({ page }) => {
  await open(page);
  for (const which of [0, 1]) await videos(page).nth(which).evaluate((video: HTMLVideoElement) => (video.loop = true));
  await watch(page).first().click();
  await expect.poll(() => state(page, 0)).toEqual(playing);
  await watch(page).click();
  await expect.poll(() => state(page, 1)).toEqual(playing);
  expect((await state(page, 0)).playing).toBe(false);
});

test('the bar at the bottom of a phone stays off a video that is playing, and comes back after it', async ({ page }) => {
  await open(page);
  await videos(page).first().evaluate((video) => scrollTo(0, video.getBoundingClientRect().top + scrollY - 40));
  await expect(bar(page)).toBeVisible();
  await watch(page).first().click();
  await expect(bar(page)).toBeHidden();
  await expect.poll(async () => (await state(page)).playing, { message: 'the video ends by itself' }).toBe(false);
  await expect(bar(page)).toBeVisible();
});

test('one that doesn’t load says so, and another tap tries again', async ({ page }) => {
  const { storage } = await open(page);
  const message = (which: 'first' | 'last') => page.locator('#videos figure')[which]().getByRole('status');
  await expect(message('first')).toBeEmpty();

  storage.works = false;
  await watch(page).first().click();
  await expect(message('first')).toHaveText('The video didn’t load. Check your connection, then tap it again.');
  await expect(message('last')).toBeEmpty();
  expect(await state(page)).toEqual({ ...atRest, captions: true });
  await expect(watch(page).first(), 'the keyboard is still at the same place').toBeFocused();

  storage.works = true;
  await watch(page).first().click();
  await expect.poll(() => state(page)).toEqual(playing);
  await expect(message('first')).toBeEmpty();
});

test('nothing moves while the pictures load, or when a video starts', async ({ page }) => {
  await open(page);
  const tops = () => page.locator('#videos h3, #questions').evaluateAll((all) => all.map((each) => each.getBoundingClientRect().top + scrollY));
  const before = await tops();
  await videos(page).last().scrollIntoViewIfNeeded();
  await watch(page).first().click();
  await expect.poll(() => state(page)).toEqual(playing);
  expect(await tops()).toEqual(before);
});

test('they stand under each other on a phone, and side by side when there is room', async ({ page }) => {
  await open(page);
  const boxes = () => videos(page).evaluateAll((all) => all.map((video) => video.getBoundingClientRect().toJSON() as DOMRect));
  const [first, second] = await boxes();
  expect(second!.top).toBeGreaterThan(first!.bottom);
  expect(first!.height / first!.width).toBeCloseTo(5 / 4, 2);

  for (const width of [768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const [left, right] = await boxes();
    expect(right!.top).toBe(left!.top);
    expect(right!.left).toBeGreaterThan(left!.right);
  }
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the browser’s own controls are there from the start', async ({ page }) => {
    await page.goto(address('open'));
    await expect(videos(page).first()).toHaveAttribute('controls');
    await expect(watch(page)).toHaveCount(0);
  });
});
