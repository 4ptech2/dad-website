import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { address, everyVersion, pagesOf } from '../support/versions.ts';

// 360 px first: most visitors are on phones.
const widths = [360, 320, 390, 768, 1280];
const pages = everyVersion.flatMap((version) => pagesOf(version).map((path) => ({ version, path })));

const sidewaysScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

for (const { version, path } of pages) {
  test.describe(`${version} ${path}`, () => {
    test('never scrolls sideways, and an accessibility check finds nothing', async ({ page }) => {
      for (const width of widths) {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(address(version, path));
        expect(await sidewaysScroll(page), `${width} px wide`).toBe(0);
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations, `${width} px wide`).toEqual([]);
      }
    });

    test('still fits a 320 px screen with text at twice the size', async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 640 });
      await page.goto(address(version, path));
      await page.addStyleTag({ content: 'html { font-size: 200%; }' });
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

    test('every link is easy to tap, and shows a clear ring when reached by keyboard', async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 640 });
      await page.goto(address(version, path));
      for (const link of await page.getByRole('link').all()) {
        const box = await link.boundingBox();
        expect(box?.width).toBeGreaterThanOrEqual(44);
        expect(box?.height).toBeGreaterThanOrEqual(44);

        await page.keyboard.press('Tab');
        await expect(link).toBeFocused();
        await expect(link).toHaveCSS('outline-width', '3px');
        await expect(link).toHaveCSS('outline-style', 'solid');
        await expect(link).toHaveCSS('outline-color', 'rgb(243, 190, 133)');
        await expect(link).toHaveCSS('outline-offset', '2px');
      }
    });
  });
}
