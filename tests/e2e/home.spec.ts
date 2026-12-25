import { expect, type Page, test } from '@playwright/test';
import { address } from '../support/versions.ts';

const phone = { width: 360, height: 740 };
const bar = (page: Page) => page.getByTestId('bar');
const showAtTheTop = (page: Page, part: string) =>
  page.locator(part).evaluate((element) => scrollTo(0, element.getBoundingClientRect().top + scrollY));

test.use({ viewport: phone });
// The bot check has tests of its own, in form.spec.ts.
test.beforeEach(({ page }) => page.route(({ hostname }) => hostname !== 'localhost', (route) => route.abort()));

test.describe('the first screen', () => {
  // 640 px is what a common phone has left inside WhatsApp or Instagram, below and above their bars.
  for (const { width, height } of [{ width: 360, height: 640 }, { width: 390, height: 664 }, phone]) {
    test(`has the name, what the club is, and the button at ${width} × ${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto(address('waitlist'));
      await expect(page.getByRole('heading', { level: 1 })).toBeInViewport({ ratio: 1 });
      await expect(page.locator('#hero').getByRole('link', { name: 'Join the waitlist' })).toBeInViewport({ ratio: 1 });
      await expect(page.getByText('Members only. 18 and over.').first()).toBeInViewport({ ratio: 1 });
    });
  }

  test('the button leads to the form', async ({ page }) => {
    await page.goto(address('waitlist'));
    await page.locator('#hero').getByRole('link', { name: 'Join the waitlist' }).click();
    await expect(page.locator('#waitlist')).toBeInViewport();
  });
});

test.describe('the dial', () => {
  /** How long each segment takes to light, when it starts, and how bright it is now. */
  const lamps = (page: Page) =>
    page.locator('#seat-fee .lamp').evaluateAll((all) =>
      all.map((lamp) => ({
        moving: lamp.getAnimations().map((animation) => {
          const { delay, duration } = animation.effect!.getTiming();
          return [delay, duration];
        }),
        brightness: Number(Number(getComputedStyle(lamp).opacity).toFixed(2)),
      })),
    );
  const lit = [0.42, 0.49, 0.56, 0.64, 0.71, 0.78, 0.85, 0.93, 1];

  test('lights its nine parts in order over 900 ms, once, when it first comes into view', async ({ page }) => {
    await page.goto(address('waitlist'));
    expect((await lamps(page)).every(({ brightness }) => brightness < 0.1), 'waits unlit').toBe(true);

    await showAtTheTop(page, '#seat-fee');
    await expect.poll(async () => (await lamps(page))[8]?.moving).toEqual([[600, 300]]);
    await expect.poll(async () => (await lamps(page)).map(({ brightness }) => brightness)).toEqual(lit);

    await page.evaluate(() => scrollTo(0, 0));
    await showAtTheTop(page, '#seat-fee');
    await page.waitForTimeout(100);
    expect((await lamps(page)).map(({ brightness }) => brightness), 'stays lit').toEqual(lit);
  });

  test('is simply lit for people who ask for less motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(address('waitlist'));
    expect((await lamps(page)).map(({ brightness }) => brightness)).toEqual(lit);
    await showAtTheTop(page, '#seat-fee');
    await page.waitForTimeout(100);
    expect((await lamps(page)).flatMap(({ moving }) => moving)).toEqual([]);
  });

  test('reads as “₹650 for 45 minutes” to a screen reader', async ({ page }) => {
    await page.goto(address('waitlist'));
    await expect(page.getByRole('img', { name: '₹650 for 45 minutes', exact: true })).toHaveCount(1);
  });
});

test.describe('the bar at the bottom of a phone', () => {
  test('shows between the hero and the form, and nowhere near either', async ({ page }) => {
    await page.goto(address('waitlist'));
    await expect(bar(page)).toBeHidden();

    await showAtTheTop(page, '#seat-fee');
    await expect(bar(page).getByRole('link', { name: 'Join the waitlist' })).toBeInViewport({ ratio: 1 });

    await bar(page).getByRole('link', { name: 'Join the waitlist' }).click();
    await expect(page.locator('#waitlist')).toBeInViewport();
    await expect(bar(page)).toBeHidden();
  });

  test('never covers the end of the page', async ({ page }) => {
    await page.goto(address('waitlist'));
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await expect(bar(page)).toBeVisible();
    const gap = await page.evaluate(() => {
      const last = [...document.querySelectorAll('footer *')].map((part) => part.getBoundingClientRect().bottom);
      return document.querySelector('[data-testid="bar"]')!.getBoundingClientRect().top - Math.max(...last);
    });
    expect(gap).toBeGreaterThanOrEqual(0);
  });

  test('never hides what the keyboard has reached', async ({ page }) => {
    await page.goto(address('waitlist'));
    const stops = 'a[href], button, summary, input:not([type="hidden"], [tabindex="-1"])';
    const count = await page.locator(stops).filter({ visible: true }).count();
    for (let i = 0; i < count + 2; i++) {
      await page.keyboard.press('Tab');
      const covered = await page.evaluate(() => {
        const cover = document.querySelector('[data-testid="bar"]')!;
        const here = document.activeElement!;
        if (cover.contains(here) || here === document.body || !cover.getClientRects().length) return null;
        const { top } = cover.getBoundingClientRect();
        return here.getBoundingClientRect().bottom > top ? here.textContent : null;
      });
      expect(covered).toBeNull();
    }
  });

  test('is not there on a computer', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(address('waitlist'));
    await showAtTheTop(page, '#seat-fee');
    await page.waitForTimeout(100);
    await expect(bar(page)).toBeHidden();
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the dial is lit and the bar stays away', async ({ page }) => {
    await page.goto(address('waitlist'));
    await expect(bar(page)).toBeHidden();
    await expect(page.locator('#seat-fee .lamp').last()).toHaveCSS('opacity', '1');
    await expect(page.locator('#seat-fee .lamp').first()).toHaveCSS('opacity', '0.42');
  });
});

for (const width of [360, 1280]) {
  test(`the picture of the room is left for later, keeps its place, and says what it is, ${width} px wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 740 });
    await page.goto(address('waitlist'));
    const picture = page.getByRole('img', { name: 'Six poker tables seen from above, each under its own lamp.' });
    await expect(picture).toHaveAttribute('loading', 'lazy');
    const before = await picture.boundingBox();
    await picture.scrollIntoViewIfNeeded();
    await expect.poll(() => picture.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth)).toBeGreaterThan(0);
    const after = await picture.boundingBox();
    expect(after?.height).toBe(before?.height);
    await expect(page.locator('#room').getByText('Concept image')).toBeVisible();
  });
}
