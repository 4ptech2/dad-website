import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { add, clear } from '../support/people.ts';
import { type Running, signIn, startWorker } from '../support/worker.ts';

let site: Running;
test.beforeAll(async () => {
  site = await startWorker('e2e-waitlist');
});
test.afterAll(() => site.stop());
test.beforeEach(async ({ context }) => {
  await clear(site.db);
  // Cloudflare adds this to every request once someone has signed in.
  await context.setExtraHTTPHeaders({ 'cf-access-jwt-assertion': await signIn() });
});

test.use({ viewport: { width: 360, height: 740 } });

const open = (page: Page) => page.goto(`${site.url}/admin`);
const rows = (page: Page) => page.locator('[data-person]');
const row = (page: Page, name: string) => rows(page).filter({ has: page.locator('[data-name]', { hasText: name }) });
const names = (page: Page) => page.locator('[data-name]');
/** Opens or closes a row by its name. */
const tap = (page: Page, name: string) => row(page, name).locator('[data-name]').click();
const saved = async (id: string | undefined) => (await site.db.prepare('SELECT * FROM applications WHERE id = ?').bind(id).first<Record<string, unknown>>())!;
const count = async () => (await site.db.prepare('SELECT count(*) AS n FROM applications').first<{ n: number }>())!.n;

test('a change of status saves by itself, and shows in the row (T11)', async ({ page }) => {
  const [id] = await add(site.db, { full_name: 'Asha Example' });
  await open(page);
  await expect(rows(page).first(), 'people come before anything else on a phone').toBeInViewport({ ratio: 1 });
  await tap(page, 'Asha');
  const status = row(page, 'Asha').getByLabel('Status');
  await status.selectOption('contacted');
  await expect(status).toHaveAccessibleDescription('Saved.');
  await expect(row(page, 'Asha').locator('[data-status]')).toHaveText('Contacted');
  expect(await saved(id)).toMatchObject({ status: 'contacted' });
});

test('a status that couldn’t be saved goes back to what it really is', async ({ page }) => {
  await add(site.db, { full_name: 'Asha Example' });
  await open(page);
  await page.route('**/api/admin/status', (route) => route.abort());
  await tap(page, 'Asha');
  const status = row(page, 'Asha').getByLabel('Status');
  await status.selectOption('approved');
  await expect(status).toHaveAccessibleDescription('Not saved. There’s no connection right now. Try again in a moment.');
  await expect(status).toHaveValue('new');
  await expect(row(page, 'Asha').locator('[data-status]')).toHaveText('New');
});

test('every row of buttons lines up with what is around it', async ({ page }) => {
  await add(site.db, { full_name: 'Asha Example' }, { full_name: 'Unsure Example', needs_review: 1 });
  await open(page);
  await tap(page, 'Asha');
  const edges = async (locator: Locator) => {
    const { x, y, width } = (await locator.boundingBox())!;
    return { left: Math.round(x), right: Math.round(x + width), top: Math.round(y) };
  };
  for (const width of [360, 1280]) {
    await page.setViewportSize({ width, height: 740 });
    const link = (name: string) => edges(row(page, 'Asha').getByRole('link', { name, exact: true }));
    const [call, whatsApp, email] = [await link('Call'), await link('WhatsApp'), await link('Email')];
    const status = await edges(row(page, 'Asha').getByLabel('Status'));
    expect(call.left, `${width} px wide`).toBe(status.left);
    expect([whatsApp.left - call.right, email.left - whatsApp.right], `${width} px wide`).toEqual([10, 10]);
    expect([whatsApp.top, email.top], `${width} px wide`).toEqual([call.top, call.top]);
  }
  const review = await edges(page.getByRole('button', { name: '1 person needs review' }));
  expect(review.right, 'the buttons above the list end where it ends').toBe((await edges(page.locator('[data-people]'))).right);
});

test.describe('notes', () => {
  const notes = (page: Page) => row(page, 'Asha').getByLabel('Notes');

  test('save by themselves after a pause, in order, and end with the newest words (T11)', async ({ page }) => {
    const [id] = await add(site.db, { full_name: 'Asha Example' });
    await open(page);
    await tap(page, 'Asha');
    let first = true;
    await page.route('**/api/admin/note', async (route) => {
      // The first save is slow. The second must not overtake it.
      if (first) await new Promise((done) => setTimeout(done, 500));
      first = false;
      await route.continue();
    });
    await notes(page).fill('Called on Monday.');
    await expect(notes(page)).toHaveAccessibleDescription('Saving…');
    await notes(page).pressSequentially(' Wants to play on Fridays.');
    await expect.poll(async () => (await saved(id)).notes).toBe('Called on Monday. Wants to play on Fridays.');
    await expect(notes(page)).toHaveAccessibleDescription('Saved.');
  });

  test('stay on the screen when they can’t be saved, and are tried again', async ({ page }) => {
    const [id] = await add(site.db, { full_name: 'Asha Example' });
    await open(page);
    await tap(page, 'Asha');
    await page.route('**/api/admin/note', (route) => route.abort());
    await notes(page).fill('Called on Monday.');
    await expect(notes(page)).toHaveAccessibleDescription(/^Not saved\. There’s no connection right now\./);

    // Looking for someone else would take the row away, and the note with it.
    await page.getByLabel('Name, phone or email').fill('zzz');
    await expect(page.getByRole('alert')).toHaveText('A note isn’t saved yet, so the list stays as it is.');
    await expect(notes(page)).toHaveValue('Called on Monday.');

    await page.unroute('**/api/admin/note');
    await notes(page).press('End');
    await notes(page).pressSequentially(' Yes.');
    await expect.poll(async () => (await saved(id)).notes).toBe('Called on Monday. Yes.');
  });

  test('that look like an ID number are refused with the reason', async ({ page }) => {
    const [id] = await add(site.db, { full_name: 'Asha Example' });
    await open(page);
    await tap(page, 'Asha');
    await notes(page).fill('PAN ABCDE1234F');
    await expect(notes(page)).toHaveAccessibleDescription('Not saved. This looks like an Aadhaar or PAN number. Those stay in the club’s own system, so the note isn’t saved.');
    expect(await saved(id)).toMatchObject({ notes: '' });
  });
});

test.describe('looking for people', () => {
  test.beforeEach(() =>
    add(site.db, { full_name: 'Asha Example', area: 'Sector 65', status: 'contacted' }, { full_name: 'Ben Sample', email: 'ben@sample.org', area: 'Noida' }, { full_name: 'Chitra Example', area: 'Noida' }),
  );

  test('happens while typing, stays out of the address, and is still there after a reload (T11)', async ({ page }) => {
    await open(page);
    await expect(names(page)).toHaveText(['Chitra Example', 'Ben Sample', 'Asha Example']);
    await page.getByLabel('Name, phone or email').fill('example');
    await expect(names(page)).toHaveText(['Chitra Example', 'Asha Example']);
    await page.getByText('Status, area and dates').click();
    await page.locator('#filter').getByLabel('Status').selectOption('new');
    await expect(names(page)).toHaveText(['Chitra Example']);
    await expect(page.locator('[data-count]')).toHaveText('1 person');
    expect(page.url()).toBe(`${site.url}/admin`);

    await page.reload();
    await expect(names(page)).toHaveText(['Chitra Example']);
    await expect(page.getByLabel('Name, phone or email')).toHaveValue('example');

    await page.getByRole('link', { name: 'Show the whole waitlist' }).click();
    await expect(names(page)).toHaveCount(3);
    await expect(page.getByLabel('Name, phone or email')).toHaveValue('');
  });

  test('shows what was asked for last, even when an earlier answer comes later', async ({ page }) => {
    await open(page);
    let first = true;
    await page.route('**/admin', async (route) => {
      const slow = first;
      first = false;
      if (slow) await new Promise((done) => setTimeout(done, 600));
      await route.continue().catch(() => {});
    });
    const search = page.getByLabel('Name, phone or email');
    await search.fill('asha');
    await search.press('Enter');
    await search.fill('ben');
    await search.press('Enter');
    await expect(names(page)).toHaveText(['Ben Sample']);
    await page.waitForTimeout(700);
    await expect(names(page)).toHaveText(['Ben Sample']);
  });

  test('works without JavaScript too', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, extraHTTPHeaders: { 'cf-access-jwt-assertion': await signIn() } });
    const page = await context.newPage();
    await open(page);
    await page.getByLabel('Name, phone or email').fill('ben');
    await page.getByRole('button', { name: 'Search' }).click();
    await expect(names(page)).toHaveText(['Ben Sample']);
    await context.close();
  });

  test('the file has the people on the screen', async ({ page }) => {
    await open(page);
    await page.getByLabel('Name, phone or email').fill('ben');
    await expect(names(page)).toHaveText(['Ben Sample']);
    const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download for Excel' }).click()]);
    expect(file.suggestedFilename()).toMatch(/^meridian-nine-waitlist-\d{4}-\d{2}-\d{2}\.csv$/);
    const text = await readFile(await file.path(), 'utf8');
    expect(text).toContain('Ben Sample');
    expect(text).not.toContain('Asha');
    await expect(names(page)).toHaveText(['Ben Sample']);
  });
});

test('“Show more” adds to the list, and moves on to the first of the new people', async ({ page }) => {
  await add(site.db, ...Array.from({ length: 70 }, (_, i) => ({ full_name: `Person number ${i + 1}` })));
  await open(page);
  await expect(rows(page)).toHaveCount(50);
  await page.getByRole('button', { name: 'Show more' }).click();
  await expect(rows(page)).toHaveCount(70);
  await expect(page.getByRole('button', { name: 'Show more' })).toHaveCount(0);
  await expect(rows(page).nth(50).locator('> details > summary')).toBeFocused();
  // Someone from the new part can be changed as well.
  await rows(page).nth(69).locator('[data-name]').click();
  await rows(page).nth(69).getByLabel('Status').selectOption('contacted');
  await expect(rows(page).nth(69).getByLabel('Status')).toHaveAccessibleDescription('Saved.');
});

test('details can be corrected. What is wrong is marked, and nothing is called saved before it is', async ({ page }) => {
  const [id] = await add(site.db, { full_name: 'Asha Exmaple', phone_e164: '+919876543210', email: 'asha@example.com' });
  await open(page);
  await tap(page, 'Asha');
  await row(page, 'Asha').getByText('Correct their details').click();
  await row(page, 'Asha').getByLabel('Full name').fill('Asha Example');
  await row(page, 'Asha').getByLabel('Phone').fill('12345');
  await row(page, 'Asha').getByRole('button', { name: 'Save the details' }).click();
  await expect(row(page, 'Asha').getByLabel('Phone')).toHaveAccessibleDescription('Enter a 10-digit Indian mobile number, or include the country code.');
  await expect(row(page, 'Asha').getByLabel('Phone')).toBeFocused();
  await expect(names(page)).toHaveText(['Asha Exmaple']);
  expect(await saved(id)).toMatchObject({ full_name: 'Asha Exmaple' });

  await row(page, 'Asha').getByLabel('Phone').fill('98765 43211');
  await row(page, 'Asha').getByRole('button', { name: 'Save the details' }).click();
  await expect(names(page)).toHaveText(['Asha Example']);
  await expect(row(page, 'Asha').getByRole('link', { name: 'Call' })).toHaveAttribute('href', 'tel:+919876543211');
  await expect(row(page, 'Asha').getByRole('link', { name: 'Call' })).toBeVisible();
  expect(await saved(id)).toMatchObject({ full_name: 'Asha Example', phone_e164: '+919876543211' });
});

test('deleting asks first, then takes the person out of the list and the database (T13)', async ({ page }) => {
  await add(site.db, { full_name: 'Asha Example', phone_e164: '+919876543210' }, { full_name: 'Asha E', phone_e164: '+919876543210' }, { full_name: 'Ben Sample' });
  await open(page);
  await tap(page, 'Asha');
  const button = row(page, 'Asha').getByRole('button', { name: 'Delete Asha Example' });
  await expect(button).toBeHidden();
  await row(page, 'Asha').getByText('Delete this person').click();
  await expect(row(page, 'Asha').getByText('This deletes Asha Example and all 2 of their entries, with the notes. It can’t be undone.')).toBeVisible();
  expect(await count()).toBe(3);

  await button.click();
  await expect(names(page)).toHaveText(['Ben Sample']);
  await expect(page.locator('[data-count]')).toHaveText('1 person');
  await expect(row(page, 'Ben').locator('> details > summary')).toBeFocused();
  await expect(page.locator('[data-news]')).toHaveText('Asha Example is deleted.');
  expect(await count()).toBe(1);

  await tap(page, 'Ben');
  await row(page, 'Ben').getByText('Delete this person').click();
  await row(page, 'Ben').getByRole('button', { name: 'Delete Ben Sample' }).click();
  await expect(page.getByText('No one has joined yet.')).toBeVisible();
});

test('a real person moves from the review list to the waitlist', async ({ page }) => {
  await add(site.db, { full_name: 'Asha Example', needs_review: 1 }, { full_name: 'Ben Sample' });
  await open(page);
  await page.getByRole('button', { name: '1 person needs review' }).click();
  await expect(names(page)).toHaveText(['Asha Example']);
  await tap(page, 'Asha');
  await row(page, 'Asha').getByRole('button', { name: 'Move to the waitlist' }).click();
  await expect(page.getByText('There’s nobody left to review.')).toBeVisible();
  await page.getByRole('link', { name: 'Show the whole waitlist' }).click();
  await expect(names(page)).toHaveText(['Ben Sample', 'Asha Example']);
  await expect(page.locator('[data-summary]')).toBeFocused();
});

test('when the sign-in has ended it says so, and what was typed is saved after signing in again', async ({ page, context }) => {
  const [id] = await add(site.db, { full_name: 'Asha Example' });
  await open(page);
  await tap(page, 'Asha');
  const notes = row(page, 'Asha').getByLabel('Notes');
  // What Cloudflare does then: it sends every request to its own sign-in page.
  await page.route('**/api/admin/**', (route) => route.fulfill({ status: 302, headers: { location: 'https://made-up.cloudflareaccess.com/sign-in' } }));
  await notes.fill('Called on Monday.');
  await expect(notes).toHaveAccessibleDescription('Not saved. Your sign-in has ended.');
  await expect(page.getByRole('alert').filter({ hasText: 'Your sign-in has ended.' })).toBeInViewport();
  const again = page.getByRole('link', { name: 'Sign in again in a new tab' });
  await expect(again).toHaveAttribute('href', '/admin');

  await page.unroute('**/api/admin/**');
  const [other] = await Promise.all([context.waitForEvent('page'), again.click()]);
  await other.close();
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); // what coming back to this tab does
  await expect(notes).toHaveAccessibleDescription('Saved.');
  await expect(page.locator('[data-notice]')).toBeHidden();
  expect(await saved(id)).toMatchObject({ notes: 'Called on Monday.' });
});

test('the download says so too, instead of doing nothing', async ({ page }) => {
  await add(site.db, { full_name: 'Asha Example' });
  await open(page);
  await page.route('**/api/admin/**', (route) => route.fulfill({ status: 302, headers: { location: 'https://made-up.cloudflareaccess.com/sign-in' } }));
  await page.getByRole('button', { name: 'Download for Excel' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Your sign-in has ended.' })).toBeInViewport();
  await expect(page).toHaveURL(`${site.url}/admin`);
});

test('the download waits for a note that is still being saved, so that the file has it', async ({ page }) => {
  await add(site.db, { full_name: 'Asha Example' });
  await open(page);
  await tap(page, 'Asha');
  await page.route('**/api/admin/note', async (route) => {
    await new Promise((done) => setTimeout(done, 500));
    await route.continue();
  });
  await row(page, 'Asha').getByLabel('Notes').fill('Called on Monday.');
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download for Excel' }).click()]);
  expect(await readFile(await file.path(), 'utf8')).toContain('Called on Monday.');
});

test('with nobody on it yet, the link to share can be copied', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await open(page);
  await page.getByRole('button', { name: 'Copy the link' }).click();
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('https://club.example.com');
});

for (const width of [360, 320, 768, 1280]) {
  test(`fits ${width} px, closed and open, and an accessibility check finds nothing`, async ({ page }) => {
    const long = { full_name: 'Venkatanarasimharajuvaripeta Subrahmanyam-Krishnamoorthy', email: `${'a-rather-long-email'.repeat(3)}@a-made-up-domain.example.com`, area: 'Golf Course Extension Road, Sector 65, Gurugram' };
    await add(
      site.db,
      { ...long, phone_e164: '+919876543210', games: '["Chess","Bridge","Backgammon"]', source: 'instagram', campaign: 'opening-night-in-gurugram' },
      { ...long, phone_e164: '+919876543210', needs_review: 1 },
      { full_name: 'Ben Sample', status: 'approved' },
      { full_name: 'Unsure Example', needs_review: 1 },
    );
    await page.setViewportSize({ width, height: 800 });
    await open(page);
    const check = async (what: string) => {
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), what).toBe(0);
      expect((await new AxeBuilder({ page }).analyze()).violations, what).toEqual([]);
    };
    await check('closed');
    await page.getByText('Status, area and dates').click();
    await tap(page, 'Venkatanarasimharajuvaripeta');
    await row(page, 'Venkatanarasimharajuvaripeta').getByText('Correct their details').click();
    await row(page, 'Venkatanarasimharajuvaripeta').getByLabel('Phone').fill('1');
    await row(page, 'Venkatanarasimharajuvaripeta').getByRole('button', { name: 'Save the details' }).click();
    await expect(row(page, 'Venkatanarasimharajuvaripeta').getByLabel('Phone')).toBeFocused();
    await row(page, 'Venkatanarasimharajuvaripeta').getByText('Delete this person').click();
    await check('open');
    if (width === 320) {
      await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 'large text').toBe(0);
    }
  });
}

test('everything can be done from the keyboard (T22)', async ({ page }) => {
  const [id] = await add(site.db, { full_name: 'Asha Example' });
  await open(page);
  await row(page, 'Asha').locator('> details > summary').focus();
  await page.keyboard.press('Enter');
  await expect(row(page, 'Asha').getByLabel('Status')).toBeVisible();
  for (let i = 0; i < 4; i++) await page.keyboard.press('Tab');
  await expect(row(page, 'Asha').getByLabel('Status')).toBeFocused();
  await page.keyboard.type('Declined');
  await expect.poll(async () => (await saved(id)).status).toBe('declined');
});
