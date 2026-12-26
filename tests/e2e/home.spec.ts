import { expect, type Page, test } from '@playwright/test';
import { address } from '../support/versions.ts';

const phone = { width: 360, height: 740 };
const showAtTheTop = (page: Page, part: string) =>
  page.locator(part).evaluate((element) => scrollTo(0, element.getBoundingClientRect().top + scrollY));

test.use({ viewport: phone });
// The bot check has tests of its own, in form.spec.ts.
test.beforeEach(({ page }) => page.route(({ hostname }) => hostname !== 'localhost', (route) => route.abort()));

test.describe('the first screen', () => {
  // 640 px is what a common phone has left inside WhatsApp or Instagram, below and above their bars.
  for (const { width, height } of [{ width: 320, height: 568 }, { width: 360, height: 640 }, { width: 390, height: 664 }, phone]) {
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

test.describe('the header', () => {
  const menu = (page: Page) => page.getByRole('banner').locator('details');

  test('stays at the top of the screen, down to the end of the page', async ({ page }) => {
    await page.goto(address('waitlist'));
    for (const part of ['#seat-fee', '#questions', 'footer']) {
      await showAtTheTop(page, part);
      await expect.poll(async () => (await page.getByRole('banner').boundingBox())?.y, part).toBe(0);
    }
    await page.getByRole('banner').getByRole('link', { name: 'Join', exact: true }).click();
    await expect(page.locator('#waitlist')).toBeInViewport();
  });

  test('has a menu that opens on a phone, and closes after a choice', async ({ page }) => {
    await page.goto(address('waitlist'));
    await expect(menu(page).getByRole('link')).toHaveCount(0);
    for (const [name, part] of [['Seat fee', '#seat-fee'], ['The club', '#room'], ['Membership', '#join'], ['Questions', '#questions'], ['Contact', '#contact']] as const) {
      await menu(page).locator('summary').click();
      await menu(page).getByRole('link', { name, exact: true }).click();
      await expect(menu(page)).not.toHaveAttribute('open');
      await expect(page.locator(part)).toBeInViewport();
    }
  });

  test('closes the menu on Escape and on a tap beside it, and leads home from another page', async ({ page }) => {
    await page.goto(address('waitlist', '/legal'));
    const button = menu(page).locator('summary');
    await button.click();
    await page.keyboard.press('Escape');
    await expect(menu(page)).not.toHaveAttribute('open');
    await expect(button).toBeFocused();
    await button.click();
    await page.mouse.click(180, 700);
    await expect(menu(page)).not.toHaveAttribute('open');
    await button.click();
    await menu(page).getByRole('link', { name: 'The club' }).click();
    await expect(page).toHaveURL(address('waitlist', '/#room'));
    await expect(page.locator('#room')).toBeInViewport();
  });

  test('has the whole menu in a row on a computer', async ({ page }) => {
    for (const width of [1000, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(address('waitlist'));
      await expect(menu(page)).toBeHidden();
      const stops = page.getByRole('banner').getByRole('link').filter({ visible: true });
      await expect(stops).toHaveText([/Meridian Nine/, 'Seat fee', 'The club', 'Membership', 'Questions', 'Contact', /Join the waitlist/]);
      const middles = await stops.evaluateAll((all) => all.map((each) => { const { top, bottom } = each.getBoundingClientRect(); return Math.round((top + bottom) / 2); }));
      expect(Math.max(...middles) - Math.min(...middles), `${width} px: all in one row`).toBeLessThan(4);
    }
  });

  test('never covers a part that a link leads to, or what the keyboard has reached, in either direction', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const part of ['seat-fee', 'room', 'join', 'waitlist', 'questions', 'contact']) {
      await page.goto(address('waitlist', `/#${part}`));
      const [header, box] = await Promise.all([page.getByRole('banner').boundingBox(), page.locator(`#${part}`).boundingBox()]);
      expect(box!.y, part).toBeGreaterThanOrEqual(header!.height);
    }
    await page.goto(address('waitlist'));
    const count = await page.locator('a[href], button, summary, input:not([type="hidden"], [tabindex="-1"])').filter({ visible: true }).count();
    for (const key of ['Tab', 'Shift+Tab']) {
      for (let i = 0; i < count; i++) {
        await page.keyboard.press(key);
        const covered = await page.evaluate(() => {
          const cover = document.querySelector('header')!;
          const here = document.activeElement!;
          if (cover.contains(here) || here === document.body) return null;
          return here.getBoundingClientRect().top < cover.getBoundingClientRect().bottom ? here.outerHTML : null;
        });
        expect(covered, key).toBeNull();
      }
    }
  });
});

test('every amount and big number stays on one line inside its box', async ({ page }) => {
  await page.goto(address('waitlist'));
  for (const width of [360, 320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 740 });
    const wrong = await page.locator('main b').evaluateAll((all) =>
      all.filter((each) => {
        const words = document.createRange();
        words.selectNodeContents(each);
        const { width, height } = words.getBoundingClientRect();
        return height > 1.6 * parseFloat(getComputedStyle(each).fontSize) || width > each.parentElement!.clientWidth;
      }).map((each) => each.textContent),
    );
    expect(wrong, `${width} px wide`).toEqual([]);
  }
});

test('nothing on the page moves by itself', async ({ page }) => {
  await page.goto(address('waitlist'));
  for (const part of ['#seat-fee', '#closing']) {
    await showAtTheTop(page, part);
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  }
});

test('on a phone the form comes before the steps, and on a computer it stands on their right', async ({ page }) => {
  await page.goto(address('waitlist'));
  const boxes = async () => Promise.all(['#waitlist', '#join ol'].map(async (part) => (await page.locator(part).boundingBox())!));
  const [form, steps] = await boxes();
  expect(form!.y + form!.height).toBeLessThan(steps!.y);
  await page.setViewportSize({ width: 1280, height: 800 });
  const [right, left] = await boxes();
  expect(left!.x + left!.width).toBeLessThan(right!.x);
});

test('the questions are closed until a tap', async ({ page }) => {
  await page.goto(address('waitlist'));
  const answer = page.locator('#questions').getByText('Anyone 18 or over who passes our ID check.');
  await expect(answer).toBeHidden();
  await page.getByText('Who can join?').click();
  await expect(answer).toBeVisible();
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the menu opens, leads to a part of the page, and every question opens', async ({ page }) => {
    await page.goto(address('waitlist'));
    await page.locator('header summary').click();
    await page.locator('header details').getByRole('link', { name: 'Questions' }).click();
    await expect(page.locator('#questions h2')).toBeInViewport();
    await page.locator('header summary').click();
    await page.getByText('Can I play online?').click();
    await expect(page.getByText('Anyone offering online play in our name isn’t us.')).toBeVisible();
  });
});

for (const width of [360, 1280]) {
  test(`the picture of the room is left for later, keeps its place, and says what it is, ${width} px wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 740 });
    await page.goto(address('waitlist'));
    const picture = page.getByRole('img', { name: 'A computer-made picture of a green poker table.' });
    await expect(picture).toHaveAttribute('loading', 'lazy');
    const before = await picture.boundingBox();
    await picture.scrollIntoViewIfNeeded();
    await expect.poll(() => picture.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth)).toBeGreaterThan(0);
    const after = await picture.boundingBox();
    expect(after?.height).toBe(before?.height);
    await expect(page.locator('#room').getByText('Concept image')).toBeVisible();
  });
}
