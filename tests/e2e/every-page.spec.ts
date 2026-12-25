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
