import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { type Running, startWorker } from '../support/worker.ts';

// The finished site in Cloudflare's own runtime, with a database these tests can look into.
let site: Running;
test.beforeAll(async () => {
  site = await startWorker('e2e-waitlist');
});
test.afterAll(() => site.stop());

test.use({ viewport: { width: 360, height: 740 } });

/** Stands in for the bot check's script, which gives the form a token a moment after it is asked. */
const botCheck = `
  let token, answer;
  const ask = () => {
    token.value = '';
    setTimeout(() => { token.value = 'a token'; answer('a token'); }, 50);
  };
  window.turnstile = {
    render(place, { callback }) {
      token = Object.assign(document.createElement('input'), { type: 'hidden', name: 'cf-turnstile-response' });
      answer = callback;
      place.append(token);
      ask();
      return 'made-up';
    },
    reset: ask,
  };`;

test.beforeEach(async ({ page }) => {
  await site.db.batch(['applications', 'tries'].map((table) => site.db.prepare(`DELETE FROM ${table}`)));
  site.outside.botCheck = 'pass';
  await page.route('https://challenges.cloudflare.com/**', (route) => route.fulfill({ contentType: 'text/javascript', body: botCheck }));
});

const saved = async () => (await site.db.prepare('SELECT * FROM applications').all<Record<string, unknown>>()).results;
const open = (page: Page, search = '') => page.goto(`${site.url}/${search}#waitlist`);
const form = (page: Page) => page.locator('#waitlist form');
const box = (page: Page, name: string) => form(page).locator(`[name="${name}"]`);
const join = (page: Page) => form(page).getByRole('button', { name: 'Join the waitlist' });
const alert = (page: Page) => form(page).getByRole('alert');

const answers = { full_name: 'Asha Example', phone: '98765 43210', email: 'asha@example.com', area: 'Sector 65' };
const ticks = ['I am 18 or over.', /^Meridian Nine may use these details/] as const;

async function fill(page: Page, changes: Partial<typeof answers> = {}) {
  for (const [name, value] of Object.entries({ ...answers, ...changes })) await box(page, name).fill(value);
  for (const label of ticks) await form(page).getByRole('checkbox', { name: label }).check();
}

test('a correct form is saved once, and lands on the page that says so (T1)', async ({ page }) => {
  await open(page);
  await fill(page);
  await join(page).click();
  await expect(page).toHaveURL(`${site.url}/welcome`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('You’re on the waitlist');
  await expect(page.getByText('We’ll contact you before we open in April–May 2027.')).toBeVisible();
  expect(await saved()).toMatchObject([{ full_name: 'Asha Example', phone_e164: '+919876543210', needs_review: 0 }]);

  await page.goBack();
  await expect(box(page, 'full_name'), 'nothing is left for the next person with this phone').toHaveValue('');
  await expect(join(page)).toBeEnabled();
});

test('a number that is already on the list gets the same screen (T5)', async ({ page }) => {
  for (const name of ['Asha Example', 'Someone Else']) {
    await open(page);
    await fill(page, { full_name: name });
    await join(page).click();
    await expect(page).toHaveURL(`${site.url}/welcome`);
  }
  expect(await saved()).toHaveLength(2);
});

test('empty boxes each get their own message, the first one gets the focus, and typed text stays (T2)', async ({ page }) => {
  await open(page);
  await box(page, 'full_name').fill('Asha Example');
  await join(page).click();

  await expect(alert(page)).toHaveText('Check the details marked below.');
  const messages = {
    phone: 'Enter a 10-digit Indian mobile number, or include the country code.',
    email: 'Enter an email address, like name@example.com.',
    area: 'Enter your sector or area, like Sector 65.',
    age_confirmed: 'You must be 18 or over to join.',
    contact_consent: 'We need your permission to contact you.',
  };
  for (const [name, message] of Object.entries(messages)) {
    await expect(box(page, name)).toHaveAccessibleDescription(message);
    await expect(form(page).getByText(message)).toBeVisible();
    await expect(box(page, name)).toHaveAttribute('aria-invalid', 'true');
  }
  await expect(box(page, 'full_name')).not.toHaveAttribute('aria-invalid');
  await expect(box(page, 'full_name')).toHaveValue('Asha Example');
  await expect(box(page, 'phone')).toBeFocused();
  await expect(box(page, 'phone')).toBeInViewport({ ratio: 1 });
  expect(await saved()).toEqual([]);

  // Each message goes as soon as the answer is right, and the line at the top goes with the last one.
  await fill(page);
  for (const message of Object.values(messages)) await expect(form(page).getByText(message)).toBeHidden();
  await expect(alert(page)).toBeHidden();
});

test('an answer is checked when someone leaves it, not while they type it', async ({ page }) => {
  await open(page);
  const message = form(page).getByText('Enter an email address, like name@example.com.');
  await box(page, 'email').pressSequentially('asha@');
  await expect(message).toBeHidden();
  await box(page, 'area').click();
  await expect(message).toBeVisible();
  await box(page, 'email').fill('asha@example.com');
  await expect(message).toBeHidden();
});

test.describe('a message that appears above doesn’t get in the way', () => {
  test('of the box in use: it stays where it was on the screen', async ({ page }) => {
    await open(page);
    await box(page, 'phone').click();
    const area = box(page, 'area');
    const before = await area.boundingBox();
    await area.click();
    await expect(form(page).getByText('Enter a 10-digit Indian mobile number')).toBeVisible();
    expect(Math.abs((await area.boundingBox())!.y - before!.y)).toBeLessThan(1.5);
  });

  test('of a link after the form: it stays too, for someone who tabs faster than the message comes', async ({ page }) => {
    await open(page);
    const link = page.locator('footer a').first();
    const before = await link.evaluate((next: HTMLElement) => {
      document.querySelector<HTMLElement>('[name="phone"]')!.focus();
      next.focus();
      return next.getBoundingClientRect().top;
    });
    await expect(form(page).getByText('Enter a 10-digit Indian mobile number')).toBeVisible();
    expect(Math.abs((await link.boundingBox())!.y - before)).toBeLessThan(1.5);
  });

  test('of a tap: what was under the finger is what gets it', async ({ page }) => {
    await open(page);
    await box(page, 'phone').click();
    const label = form(page).getByText('I am 18 or over.');
    await label.scrollIntoViewIfNeeded();
    const { x, y, height } = (await label.boundingBox())!;
    await page.mouse.move(x + 20, y + height - 3);
    await page.mouse.down();
    await page.waitForTimeout(150);
    await page.mouse.up();
    await expect(form(page).getByText('Enter a 10-digit Indian mobile number')).toBeVisible();
    await expect(box(page, 'age_confirmed')).toBeChecked();
  });
});

test('while it is saving, the button says so and a second press does nothing', async ({ page }) => {
  const sent: string[] = [];
  let answer = () => {};
  await page.route('**/api/waitlist', async (route) => {
    sent.push(route.request().postData() ?? '');
    await new Promise<void>((done) => (answer = done));
    await route.continue();
  });
  await open(page);
  await fill(page);
  await join(page).click();
  const saving = form(page).getByRole('button', { name: 'Joining…' });
  await expect(saving).toHaveAttribute('aria-disabled', 'true');
  await saving.click({ force: true });
  await box(page, 'full_name').press('Enter');
  await expect.poll(() => sent.length).toBe(1);
  await page.waitForTimeout(100);
  answer();
  await expect(page).toHaveURL(`${site.url}/welcome`);
  expect(sent).toHaveLength(1);
  expect(await saved()).toHaveLength(1);
});

test('the button still says so when a slow page finishes loading in the meantime', async ({ page }) => {
  let arrive = () => {};
  const pictures = new Promise<void>((done) => (arrive = done));
  await page.route('**', async (route) => {
    if (route.request().resourceType() !== 'image') return route.fallback();
    await pictures;
    await route.continue();
  });
  await page.route('**/api/waitlist', () => {}); // never answers
  await page.goto(`${site.url}/#waitlist`, { waitUntil: 'domcontentloaded' });
  await fill(page);
  const button = form(page).locator('[type="submit"]');
  await button.click();
  await expect(button).toHaveText('Joining…');

  const loaded = page.waitForEvent('load');
  arrive();
  await loaded;
  expect(await button.evaluate((element) => [element.textContent, element.getAttribute('aria-disabled')])).toEqual(['Joining…', 'true']);

  // What a browser says when someone goes back to a page that it kept as it was. This browser never keeps one.
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  await expect(join(page), 'then the button is for the next try').toBeEnabled();
});

test('when the connection drops, it says what to do, keeps what was typed, and a second try works', async ({ page }) => {
  await page.route('**/api/waitlist', (route) => route.abort());
  await open(page);
  await fill(page);
  await join(page).click();
  await expect(alert(page)).toHaveText('We couldn’t save your details. Check your connection and press Join the waitlist again.');
  await expect(alert(page)).toBeInViewport({ ratio: 1 });
  await expect(box(page, 'full_name')).toHaveValue('Asha Example');

  await page.unroute('**/api/waitlist');
  await join(page).click();
  await expect(page).toHaveURL(`${site.url}/welcome`);
  expect(await saved()).toHaveLength(1);
});

test('after too many tries, it says when to come back (T8)', async ({ page }) => {
  await open(page);
  await fill(page);
  for (let i = 0; i < 20; i++) {
    await page.request.post(`${site.url}/api/waitlist`, { headers: { origin: site.url }, form: { full_name: 'Asha Example' } });
  }
  await join(page).click();
  await expect(alert(page)).toHaveText('Too many tries from this network. Wait ten minutes, or write to hello@example.com.');
  await expect(alert(page).getByRole('link', { name: 'hello@example.com' })).toHaveAttribute('href', 'mailto:hello@example.com');
  expect(await saved()).toEqual([]);
});

test('when the server finds something the page didn’t, its message shows by the answer', async ({ page }) => {
  await page.route('**/api/waitlist', (route) => route.fulfill({ status: 422, json: { errors: { phone: 'A message from the server.' } } }));
  await open(page);
  await fill(page);
  await join(page).click();
  await expect(box(page, 'phone')).toHaveAccessibleDescription('A message from the server.');
  await expect(box(page, 'phone')).toBeFocused();
  await expect(alert(page)).toHaveText('Check the details marked below.');
});

test.describe('the bot check', () => {
  test('is loaded only when the form is close', async ({ page }) => {
    const asked: string[] = [];
    page.on('request', (request) => {
      if (!request.url().startsWith(site.url)) asked.push(new URL(request.url()).host);
    });
    await page.goto(site.url, { waitUntil: 'networkidle' });
    expect(asked).toEqual([]);
    await form(page).scrollIntoViewIfNeeded();
    await expect.poll(() => asked).toEqual(['challenges.cloudflare.com']);
  });

  test('costs nobody their place when it is blocked (T6)', async ({ page }) => {
    await page.route('https://challenges.cloudflare.com/**', (route) => route.abort());
    await open(page);
    await fill(page);
    await join(page).click();
    await expect(page).toHaveURL(`${site.url}/welcome`);
    expect(await saved()).toMatchObject([{ needs_review: 1 }]);
  });

  test('nor when it never answers', async ({ page }) => {
    await page.route('https://challenges.cloudflare.com/**', () => {});
    // The page may never finish loading then, and nobody waits for that.
    await page.goto(`${site.url}/#waitlist`, { waitUntil: 'domcontentloaded' });
    await fill(page);
    await join(page).click();
    await expect(page).toHaveURL(`${site.url}/welcome`, { timeout: 10_000 });
    expect(await saved()).toMatchObject([{ needs_review: 1 }]);
  });
});

test('the ad someone came from is saved with their entry, and nothing about it is left on their phone', async ({ page, context }) => {
  await open(page, `?utm_source=instagram&utm_medium=paid&utm_campaign=${'x'.repeat(150)}&utm_term=ignored`);
  await fill(page);
  await join(page).click();
  await expect(page).toHaveURL(`${site.url}/welcome`);
  expect(await saved()).toMatchObject([{ source: 'instagram', medium: 'paid', campaign: 'x'.repeat(100) }]);
  expect((await context.storageState()).origins).toEqual([]);
  expect(await context.cookies()).toEqual([]);
});

test('the whole form can be filled in and sent from the keyboard (T22)', async ({ page }) => {
  await open(page);
  await box(page, 'full_name').focus();
  for (const text of Object.values(answers)) {
    await page.keyboard.type(text);
    await page.keyboard.press('Tab');
  }
  await page.keyboard.press('Space');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Space');
  await page.keyboard.press('Tab');
  await expect(form(page).getByRole('link', { name: /privacy notice/ })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(join(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`${site.url}/welcome`);
});

test('the trap for programs can’t be reached by a person', async ({ page }) => {
  await open(page);
  await expect(box(page, 'leave_empty')).not.toBeInViewport();
  await expect(box(page, 'leave_empty')).toHaveAttribute('tabindex', '-1');
  await expect(form(page).getByRole('textbox')).toHaveCount(3); // the area is a combobox, because it has suggestions
});

test('the privacy notice opens beside the form, so nothing typed is lost', async ({ page, context }) => {
  await open(page);
  await box(page, 'full_name').fill('Asha Example');
  const [notice] = await Promise.all([context.waitForEvent('page'), form(page).getByRole('link', { name: /privacy notice/ }).click()]);
  await expect(notice.getByRole('heading', { level: 1 })).toHaveText('Privacy notice');
  await expect(box(page, 'full_name')).toHaveValue('Asha Example');
  await expect(box(page, 'contact_consent')).not.toBeChecked();
});

test('it is comfortable on a phone: big boxes, readable text, the right keyboard and suggestions', async ({ page }) => {
  await open(page);
  for (const name of Object.keys(answers)) {
    const { height, width } = (await box(page, name).boundingBox())!;
    expect(height, name).toBeGreaterThanOrEqual(48);
    expect(width, 'the whole width of the form’s panel').toBe(282);
    expect(await box(page, name).evaluate((input) => parseFloat(getComputedStyle(input).fontSize)), name).toBeGreaterThanOrEqual(16);
  }
  await expect(box(page, 'full_name')).toHaveAttribute('autocomplete', 'name');
  await expect(box(page, 'phone')).toHaveAttribute('type', 'tel');
  await expect(box(page, 'phone')).toHaveAttribute('autocomplete', 'tel');
  await expect(box(page, 'email')).toHaveAttribute('type', 'email');
  await expect(box(page, 'email')).toHaveAttribute('autocomplete', 'email');
  const suggestions = await box(page, 'area').evaluate((input: HTMLInputElement) => [...input.list!.options].map((option) => option.value));
  expect(suggestions).toEqual(expect.arrayContaining(['Sector 53', 'Sector 65', 'Golf Course Road', 'DLF Phase 5', 'Noida']));
  for (const label of ticks) {
    const row = form(page).locator('.tick', { has: page.getByRole('checkbox', { name: label }) });
    expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
});

test('the “Next” key on a phone’s keyboard goes to the next box, and never sends the form early', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.route('https://challenges.cloudflare.com/**', (route) => route.abort());
  await open(page);
  await box(page, 'full_name').tap();
  for (const [name, next] of [['full_name', 'phone'], ['phone', 'email'], ['email', 'area']] as const) {
    await expect(box(page, name)).toHaveAttribute('enterkeyhint', 'next');
    await page.keyboard.press('Enter');
    await expect(box(page, next)).toBeFocused();
  }
  await expect(box(page, 'area')).toHaveAttribute('enterkeyhint', 'done');
  await page.keyboard.press('Enter');
  await expect(box(page, 'area')).not.toBeFocused();
  await expect(alert(page)).toBeHidden();
  await context.close();
});

for (const width of [360, 320, 1280]) {
  test(`with every message showing, it fits ${width} px and an accessibility check finds nothing`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await open(page);
    await join(page).click();
    await expect(alert(page)).toBeVisible();
    expect((await new AxeBuilder({ page }).include('#waitlist').analyze()).violations).toEqual([]);
    if (width === 320) await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  });
}

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('a correct form is saved, and lands on the same page (T1)', async ({ page }) => {
    await open(page);
    await fill(page);
    await join(page).click();
    await expect(page).toHaveURL(`${site.url}/welcome`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('You’re on the waitlist');
    expect(await saved()).toMatchObject([{ full_name: 'Asha Example', needs_review: 1 }]);
  });

  test('a slip comes back marked, with everything else still filled in, and can be put right (T2)', async ({ page }) => {
    await open(page);
    await fill(page, { phone: '12345' });
    await join(page).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Join the waitlist');
    await expect(page.getByRole('alert')).toHaveText('Check the details marked below.');
    const phone = page.locator('[name="phone"]');
    await expect(phone).toHaveAccessibleDescription('Enter a 10-digit Indian mobile number, or include the country code.');
    await expect(phone).toBeFocused();
    await expect(page.locator('[name="email"]')).toHaveValue('asha@example.com');
    await expect(page.locator('[name="age_confirmed"]')).toBeChecked();

    await phone.fill('98765 43210');
    await page.getByRole('button', { name: 'Join the waitlist' }).click();
    await expect(page).toHaveURL(`${site.url}/welcome`);
    expect(await saved()).toHaveLength(1);
  });
});
