import { expect, type Page, test } from '@playwright/test';
import { address } from '../support/versions.ts';
import { type Running, startWorker } from '../support/worker.ts';

// A waitlist site with Meta's pixel on, running in Cloudflare's own runtime.
let site: Running;
test.beforeAll(async () => {
  site = await startWorker('e2e-pixel');
});
test.afterAll(() => site.stop());

test.use({ viewport: { width: 360, height: 640 } });

/** Stands in for Meta's script. Like the real one, it sets a cookie, and asks for a tiny picture for every event. */
const metaScript = `
  const { fbq } = window;
  let id;
  document.cookie = '_fbp=made-up; path=/; max-age=9999';
  fbq.callMethod = (...call) => {
    window.calls = [...(window.calls ?? []), call];
    const [what, name, data = {}, { eventID } = {}] = call;
    if (what === 'init') id = name;
    if (what === 'track') new Image().src = 'https://www.facebook.com/tr/?' + new URLSearchParams({ id, ev: name, dl: location.href, cd: JSON.stringify(data), ...(eventID && { eid: eventID }) });
  };
  while (fbq.queue.length) fbq.callMethod(...fbq.queue.shift());`;

/** Every address asked for outside this site, in any tab, and what each event said. */
async function watch(page: Page) {
  const context = page.context();
  const asked: string[] = [];
  context.on('request', (request) => {
    const { protocol, hostname, port } = new URL(request.url());
    // A tap on an email link opens the email app, which asks nothing of any site.
    if (protocol.startsWith('http') && port !== new URL(site.url).port && hostname !== 'challenges.cloudflare.com') asked.push(request.url());
  });
  await context.route('https://challenges.cloudflare.com/**', (route) => route.abort());
  await context.route('https://connect.facebook.net/**', (route) => route.fulfill({ contentType: 'text/javascript', body: metaScript }));
  await context.route('https://www.facebook.com/**', (route) => route.fulfill({ contentType: 'image/gif', body: Buffer.from('R0lGODlhAQABAAAAACw=', 'base64') }));
  const events = () =>
    asked
      .map((each) => new URL(each))
      .filter(({ hostname }) => hostname === 'www.facebook.com')
      .map(({ searchParams }) => ({ event: searchParams.get('ev'), page: new URL(searchParams.get('dl')!).pathname, data: searchParams.get('cd'), id: searchParams.get('eid') }));
  return { asked, events };
}

const question = (page: Page) => page.getByRole('region', { name: 'Cookie choices' });
const allow = (page: Page) => question(page).getByRole('button', { name: 'Allow', exact: true });
const refuse = (page: Page) => question(page).getByRole('button', { name: 'Don’t allow' });
const bar = (page: Page) => page.getByTestId('bar');
const reopen = (page: Page) => page.getByRole('contentinfo').getByRole('button', { name: 'Cookie choices' });
const showAtTheTop = (page: Page, part: string) =>
  page.locator(part).evaluate((element) => scrollTo(0, element.getBoundingClientRect().top + scrollY));
const open = (page: Page, path = '/') => page.goto(site.url + path);

async function join(page: Page) {
  const form = page.locator('#waitlist form');
  for (const [name, value] of Object.entries({ full_name: 'Asha Example', phone: '98765 43210', email: 'asha@example.com', area: 'Sector 65' })) {
    await form.locator(`[name="${name}"]`).fill(value);
  }
  for (const label of ['I am 18 or over.', /^Meridian Nine may use these details/]) await form.getByRole('checkbox', { name: label }).check();
  await form.getByRole('button', { name: 'Join the waitlist' }).click();
}

test('nothing goes to Meta before an answer, or after “Don’t allow” (T19)', async ({ page, context }) => {
  const { asked } = await watch(page);
  for (const path of ['/', '/faq', '/privacy']) await open(page, path);
  await expect(question(page)).toContainText('May we use Meta’s pixel to see which ads bring people here? It sets cookies on your phone. The site works the same either way.');
  await refuse(page).click();
  await expect(question(page)).toBeHidden();

  for (const path of ['/faq', '/', '/welcome']) {
    await open(page, path);
    await expect(reopen(page)).toBeVisible();
    await expect(question(page), 'nobody is asked twice').toBeHidden();
  }
  await page.getByRole('contentinfo').getByRole('link', { name: 'hello@example.com' }).click();
  expect(asked).toEqual([]);
  expect(await context.cookies()).toEqual([]);
});

test('after “Allow”, each page counts once, and the pixel is told to add nothing by itself', async ({ page }) => {
  const { events } = await watch(page);
  await open(page, '/faq');
  await allow(page).click();
  await expect.poll(events).toEqual([{ event: 'PageView', page: '/faq', data: '{}', id: null }]);
  expect(await page.evaluate(() => (window as unknown as { calls: unknown[] }).calls)).toEqual([
    ['set', 'autoConfig', false, '1234567890123456'],
    ['init', '1234567890123456'],
    ['track', 'PageView'],
  ]);

  await open(page, '/legal');
  await expect.poll(events).toHaveLength(2);
  await expect(question(page)).toBeHidden();
});

test('an entry counts once, and none of its details go to Meta (T20)', async ({ page }) => {
  const { asked, events } = await watch(page);
  await open(page, '/faq');
  await allow(page).click();
  await expect.poll(events).toHaveLength(1);
  await open(page, '/#waitlist');
  await join(page);
  await expect(page).toHaveURL(`${site.url}/welcome`);

  const leads = () => events().filter(({ event }) => event === 'Lead');
  await expect.poll(leads).toEqual([{ event: 'Lead', page: '/welcome', data: '{}', id: expect.stringMatching(/^[0-9a-f-]{36}$/) }]);
  const { id } = (await site.db.prepare('SELECT id FROM applications').first<{ id: string }>())!;
  for (const detail of [id, 'Asha', '98765', 'asha@example.com', 'Sector']) {
    expect(asked.map(decodeURIComponent).join('\n').replaceAll('+', ' ')).not.toContain(detail);
  }

  await page.reload();
  await expect.poll(() => events().filter(({ page }) => page === '/welcome').map(({ event }) => event)).toEqual(['PageView', 'Lead', 'PageView']);
});

test('an entry that wasn’t saved, or a look at the last page, doesn’t count as one', async ({ page }) => {
  const { events } = await watch(page);
  await open(page, '/faq');
  await allow(page).click();
  await expect.poll(events).toHaveLength(1);
  await page.route('**/api/waitlist', (route) => route.fulfill({ status: 503, json: { message: 'Not now.' } }));
  await open(page, '/#waitlist');
  await join(page);
  await expect(page.getByText('Not now.')).toBeVisible();
  await expect.poll(events).toHaveLength(2);
  await open(page, '/welcome');
  await expect.poll(() => events().map(({ event }) => event)).toEqual(['PageView', 'PageView', 'PageView']);
});

test('someone who allows it on the last page is counted there', async ({ page }) => {
  const { events } = await watch(page);
  await open(page, '/#waitlist');
  await join(page);
  await expect(page).toHaveURL(`${site.url}/welcome`);
  await allow(page).click();
  await expect.poll(() => events().map(({ event }) => event)).toEqual(['PageView', 'Lead']);
});

test('getting in touch says only which way', async ({ page }) => {
  const { events } = await watch(page);
  await open(page, '/faq');
  await allow(page).click();
  // The apps these open don't exist here, and the page has to stay.
  await page.evaluate(() => addEventListener('click', (event) => event.preventDefault()));
  const foot = page.getByRole('contentinfo');
  await foot.getByRole('link', { name: 'hello@example.com' }).click();
  await foot.getByRole('link', { name: '+91 98765 43210' }).click();
  await page.getByRole('banner').getByRole('link', { name: 'Ask a question' }).click();
  await expect.poll(() => events().slice(1)).toEqual(['email', 'phone', 'whatsapp'].map((method) => ({ event: 'Contact', page: '/faq', data: `{"method":"${method}"}`, id: null })));
});

test('people can change their mind, and then it all stops at once', async ({ page, context }) => {
  const { asked, events } = await watch(page);
  await open(page, '/faq');
  await allow(page).click();
  await expect.poll(events).toHaveLength(1);
  expect((await context.cookies()).map(({ name }) => name)).toEqual(['_fbp']);

  await reopen(page).click();
  await expect(question(page)).toBeFocused();
  await expect(question(page)).toContainText('Your answer so far: Allow.');
  await refuse(page).click();
  await expect(question(page)).toBeHidden();
  await expect(reopen(page), 'the keyboard carries on from where it was').toBeFocused();
  expect(await context.cookies()).toEqual([]);

  const before = asked.length;
  await page.getByRole('contentinfo').getByRole('link', { name: 'hello@example.com' }).click();
  await open(page, '/legal');
  await reopen(page).click();
  await expect(question(page)).toContainText('Your answer so far: Don’t allow.');
  expect(asked).toHaveLength(before);
});

test('changing it back and forth on one page counts that page once', async ({ page }) => {
  const { events } = await watch(page);
  await open(page, '/faq');
  await allow(page).click();
  await expect.poll(events).toHaveLength(1);
  for (const answer of [refuse, allow]) {
    await reopen(page).click();
    await answer(page).click();
  }
  await page.getByRole('contentinfo').getByRole('link', { name: 'hello@example.com' }).click();
  await expect.poll(() => events().map(({ event }) => event)).toEqual(['PageView', 'Contact']);
});

test('“Don’t allow” also removes cookies that Meta set for the whole address, and counts in every tab', async ({ page, context }) => {
  const www = site.url.replace(/\/\/[^:]+/, '//www.club.localhost');
  const { asked, events } = await watch(page);
  await context.route('https://connect.facebook.net/**', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: metaScript.replace('path=/;', 'path=/; domain=.club.localhost;') }),
  );
  await page.goto(`${www}/faq`);
  await allow(page).click();
  await expect.poll(async () => (await context.cookies()).map(({ domain }) => domain)).toEqual(['.club.localhost']);

  const other = await context.newPage();
  await other.goto(`${www}/privacy`);
  await expect.poll(() => events().map(({ page }) => page)).toEqual(['/faq', '/privacy']);
  await reopen(other).click();
  await refuse(other).click();
  await expect.poll(() => context.cookies()).toEqual([]);

  const before = asked.filter((each) => each.startsWith('https://www.facebook.com/')).length;
  await page.evaluate(() => addEventListener('click', (event) => event.preventDefault()));
  await page.getByRole('contentinfo').getByRole('link', { name: 'hello@example.com' }).click();
  await page.waitForTimeout(200);
  expect(asked.filter((each) => each.startsWith('https://www.facebook.com/'))).toHaveLength(before);
});

test('a page that repeats what someone typed never has the pixel on it', async ({ page }) => {
  const { events } = await watch(page);
  await open(page, '/faq');
  await allow(page).click();
  await expect.poll(events).toHaveLength(1);
  await open(page, '/#waitlist');
  await expect.poll(events).toHaveLength(2);
  await page.locator('#waitlist [name="full_name"]').fill('Asha Example');
  // What the browser does when our own script is missing.
  await page.locator('#waitlist form').evaluate((form: HTMLFormElement) => HTMLFormElement.prototype.submit.call(form));
  await expect(page).toHaveURL(`${site.url}/api/waitlist`);
  await expect(page.locator('[name="full_name"]')).toHaveValue('Asha Example');
  await expect(reopen(page)).toBeHidden();
  await page.waitForTimeout(200);
  expect(events().map(({ page }) => page)).toEqual(['/faq', '/']);
});

test('both answers get the same size and weight', async ({ page }) => {
  await open(page, '/faq');
  for (const width of [320, 360, 1280]) {
    await page.setViewportSize({ width, height: 640 });
    const look = (button: ReturnType<typeof allow>) =>
      button.evaluate((element) => {
        const { width, height } = element.getBoundingClientRect();
        const { color, backgroundColor, border, fontSize, fontWeight } = getComputedStyle(element);
        return { width: Math.round(width), height: Math.round(height), color, backgroundColor, border, fontSize, fontWeight };
      });
    expect(await look(allow(page)), `${width} px wide`).toEqual(await look(refuse(page)));
  }
});

test.describe('the question stays out of the way', () => {
  test('of the main button and the form, and the bar waits until it is answered', async ({ page }) => {
    await open(page);
    await expect(question(page)).toBeHidden();
    await showAtTheTop(page, '#seat-fee');
    await expect(question(page)).toBeInViewport({ ratio: 1 });
    await expect(bar(page)).toBeHidden();

    await showAtTheTop(page, '#waitlist');
    await expect(question(page)).toBeHidden();
    await showAtTheTop(page, '#seat-fee');
    await refuse(page).click();
    await expect(bar(page)).toBeVisible();
  });

  for (const path of ['/faq', '/']) {
    test(`of the end of ${path}, and of anything the keyboard reaches there`, async ({ page }) => {
      await open(page, path);
      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      await expect(question(page)).toBeVisible();
      const lowest = await page.evaluate(() => Math.max(...[...document.querySelectorAll('footer *')].map((part) => part.getBoundingClientRect().bottom)));
      expect(lowest).toBeLessThanOrEqual((await question(page).boundingBox())!.y);

      await page.evaluate(() => scrollTo(0, 0));
      const stops = await page.locator('a[href], button, summary, input:not([type="hidden"], [tabindex="-1"])').filter({ visible: true }).count();
      for (let i = 0; i < stops + 2; i++) {
        await page.keyboard.press('Tab');
        const covered = await page.evaluate(() => {
          const cover = document.querySelector('[data-cookies]')!;
          const here = document.activeElement!;
          if (cover.contains(here) || here === document.body || getComputedStyle(cover).visibility === 'hidden') return null;
          return here.getBoundingClientRect().bottom > cover.getBoundingClientRect().top ? here.textContent : null;
        });
        expect(covered).toBeNull();
      }
    });
  }

  test('of the news that someone is on the list', async ({ page }) => {
    await open(page, '/welcome');
    const top = (await question(page).boundingBox())!.y;
    for (const words of ['You’re on the waitlist', 'We’ll contact you before we open', 'Changed your mind?']) {
      const { y, height } = (await page.getByRole('main').getByText(words).boundingBox())!;
      expect(y + height, words).toBeLessThanOrEqual(top);
    }
  });

  test('and on a small screen with large text it can still be read and answered', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 480 });
    await open(page, '/faq');
    await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
    const { y, height } = (await question(page).boundingBox())!;
    expect(y).toBeGreaterThanOrEqual(0);
    expect(y + height).toBeLessThanOrEqual(480);
    await refuse(page).click();
    await expect(question(page)).toBeHidden();
  });
});

test('the site works when the browser keeps nothing', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await watch(page);
  await page.addInitScript(() => {
    for (const store of ['localStorage', 'sessionStorage']) {
      Object.defineProperty(window, store, { get: () => { throw new DOMException('Not here.', 'SecurityError'); } });
    }
  });
  await open(page, '/faq');
  await allow(page).click();
  await expect(question(page)).toBeHidden();
  await open(page, '/#waitlist');
  await join(page);
  await expect(page).toHaveURL(`${site.url}/welcome`);
  expect(errors).toEqual([]);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('there is no pixel, so there is nothing to ask', async ({ page }) => {
    await page.goto(address('pixel', '/faq'));
    await expect(question(page)).toBeHidden();
    await expect(page.getByText('Cookie choices')).toBeHidden();
  });
});
