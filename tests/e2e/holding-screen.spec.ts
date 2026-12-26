import { expect, test } from '@playwright/test';
import { address, longEmail, shortEmail, type Version } from '../support/versions.ts';

for (const version of ['locked-email', 'paused', 'paused-email'] satisfies Version[]) {
  // 560 px is a small phone after WhatsApp or Instagram has drawn its own bars.
  test(`${version} fits on one small phone screen`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 560 });
    await page.goto(address(version));
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(560);
  });
}

for (const { version, email } of [
  { version: 'locked-email', email: shortEmail },
  { version: 'paused-email', email: longEmail },
] satisfies { version: Version; email: string }[]) {
  test(`${version} opens an email to the club`, async ({ page }) => {
    await page.goto(address(version));
    await expect(page.getByRole('link', { name: email })).toHaveAttribute('href', `mailto:${email}`);
  });
}

test('the club’s own font is used, not a stand-in', async ({ page }) => {
  await page.goto(address('paused'));
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].map(({ family, status }) => `${family.replaceAll('"', '')}: ${status}`);
  });
  expect(loaded).toEqual(['M9 Display: loaded', 'Anek M9 Text: loaded']);
});

test('a wrong address says so, and leads home', async ({ page }) => {
  const response = await page.goto(address('current', '/no-such-page'));
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');
  await page.getByRole('link', { name: 'Go to the home page' }).click();
  await expect(page).toHaveURL(address('current'));
});
