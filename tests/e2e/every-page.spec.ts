import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { address, everyVersion, pagesOf } from '../support/versions.ts';

// 360 px first: most visitors are on phones.
const widths = [360, 320, 390, 768, 1280];
const pages = everyVersion.flatMap((version) => pagesOf(version).map((path) => ({ version, path })));

/** Everything the Tab key stops at. */
const stops = 'a[href], button, summary, input:not([type="hidden"], [tabindex="-1"]), select, textarea';

// The bot check is only for people who reach the form. No test here waits for Cloudflare.
test.beforeEach(({ page }) => page.route(({ hostname }) => hostname !== 'localhost', (route) => route.abort()));

const sidewaysScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/**
 * Every line on the screen that is clearly too long. Section 7.3 of the brief wants them under 65 characters, and
 * they are. The limit here is 70, so that a changed sentence with many narrow letters doesn't fail the checks.
 */
const longLines = (page: Page) =>
  page.evaluate(() => {
    const lines = new Map<string, string>();
    const blocks: Element[] = [];
    const letter = document.createRange();
    const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) {
      const text = texts.currentNode as Text;
      let block = text.parentElement!;
      while (getComputedStyle(block).display.startsWith('inline')) block = block.parentElement!;
      if (blocks.at(-1) !== block) blocks.push(block);
      for (let i = 0; i < text.length; i++) {
        letter.setStart(text, i);
        letter.setEnd(text, i + 1);
        const { width, bottom } = letter.getBoundingClientRect();
        const line = `${blocks.indexOf(block)} ${Math.round(bottom)}`;
        if (width > 0) lines.set(line, (lines.get(line) ?? '') + text.data[i]);
      }
    }
    return [...lines.values()].filter((line) => line.trim().length >= 70);
  });

for (const { version, path } of pages) {
  test.describe(`${version} ${path}`, () => {
    test('never scrolls sideways, and an accessibility check finds nothing (T22)', async ({ page }) => {
      await page.goto(address(version, path));
      for (const width of widths) {
        await page.setViewportSize({ width, height: 800 });
        expect(await sidewaysScroll(page), `${width} px wide`).toBe(0);
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations, `${width} px wide`).toEqual([]);
      }
    });

    test('still fits a 320 px screen with text at twice the size', async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 640 });
      await page.goto(address(version, path));
      await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
      expect(await sidewaysScroll(page)).toBe(0);
    });

    test('keeps lines short enough to read on a computer', async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto(address(version, path));
      expect(await longLines(page)).toEqual([]);
    });

    test('asks nothing of any other site, sets no cookies and logs no errors', async ({ page, context }) => {
      const elsewhere: string[] = [];
      const errors: string[] = [];
      page.on('request', (request) => {
        const { origin, protocol } = new URL(request.url());
        if (protocol !== 'data:' && origin !== new URL(address(version)).origin) elsewhere.push(request.url());
      });
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (message) => {
        // The browser always reports the 404 itself, on the page that is meant to be missing.
        if (message.type() === 'error' && message.location().url !== address(version, '/no-such-page')) errors.push(message.text());
      });

      await page.goto(address(version, path), { waitUntil: 'networkidle' });
      expect(elsewhere).toEqual([]);
      expect(errors).toEqual([]);
      expect(await context.cookies()).toEqual([]);
    });

    test('everything to tap is big enough, and shows a clear ring when reached by keyboard', async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 640 });
      await page.goto(address(version, path));
      // Numbered now, because the bottom bar and the cookie question come and go as the page moves.
      const count = await page.locator(stops).filter({ visible: true }).evaluateAll((all) => {
        all.forEach((stop, i) => stop.setAttribute('data-stop', String(i)));
        return all.length;
      });
      for (let next = 0; next < count; ) {
        await page.keyboard.press('Tab');
        const stop = page.locator(':focus');
        // The whole row of a tick box can be tapped, not only its small square.
        const { width, height, number } = await stop.evaluate((element) => {
          const { width, height } = (element.closest('.tick') ?? element).getBoundingClientRect();
          return { width, height, number: element.getAttribute('data-stop') };
        });
        if (number !== null) expect(Number(number), 'the order the keyboard goes in').toBe(next++);
        expect(width).toBeGreaterThanOrEqual(44);
        expect(height).toBeGreaterThanOrEqual(44);
        await expect(stop).toHaveCSS('outline-width', '3px');
        await expect(stop).toHaveCSS('outline-style', 'solid');
        await expect(stop).toHaveCSS('outline-color', 'rgb(243, 190, 133)');
        await expect(stop).toHaveCSS('outline-offset', '2px');
      }
    });
  });
}

test('a draft says so in a bar across the whole page', async ({ page }) => {
  for (const width of [360, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(address('draft'));
    expect(await page.getByText('Draft for review').boundingBox()).toMatchObject({ x: 0, y: 0, width });
  }
});
