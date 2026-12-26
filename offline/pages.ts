import { globSync } from 'node:fs';
import { join } from 'node:path';
import type { Browser, Page } from '@playwright/test';

/** What someone could type. All of it is made up. */
const typed = { full_name: 'Asha Rao', phone: '98765 43210', email: 'asha@example.com', area: 'Sector 65' };
const refusal = 'This offline copy can’t save entries.';

/**
 * Opens the first page and then every page that a link leads to, and tries the form. Says what goes wrong, in
 * plain words. "address" is where the copy runs, and "folder" is the copy itself.
 */
export async function checkPages(browser: Browser, address: string, folder: string): Promise<{ links: number; pages: number; problems: string[] }> {
  const context = await browser.newContext({ viewport: { width: 360, height: 740 } });
  const page = await context.newPage();
  const problems: string[] = [];
  const at = () => new URL(page.url()).pathname;
  const asked: string[] = [];
  context.on('request', (request) => asked.push(request.url()));
  page.on('response', (answer) => answer.status() >= 400 && problems.push(`${at()}: ${answer.url()} gives ${answer.status()}.`));
  page.on('pageerror', (error) => problems.push(`${at()}: ${error.message}`));
  page.on('console', (message) => message.type() === 'error' && problems.push(`${at()}: ${message.text()}`));

  // It grows while it is read, because pages lead to more pages.
  const links = new Set(['/']);
  const seen = new Set<string>();
  for (const link of links) {
    await page.goto(address + link);
    if (link.includes('#') && (await page.locator(':target').count()) !== 1) problems.push(`${link} leads to a part that isn’t there.`);
    if (seen.has(at())) continue;
    seen.add(at());
    for (const problem of await lookOver(page)) problems.push(`${at()}: ${problem}`);
    for (const href of await page.locator('a').evaluateAll((all) => all.map((each) => (each as HTMLAnchorElement).href))) {
      if (href.startsWith(`${address}/`)) links.add(href.slice(address.length));
    }
  }
  const files = globSync('**/*.html', { cwd: join(folder, 'app') }).map((file) => (file === 'index.html' ? '/' : `/${file}`));
  for (const file of files) if (!seen.has(file)) problems.push(`No link leads to ${file}.`);

  problems.push(...(await tryForm(page, address, asked)));
  const stored = await page.evaluate(() => [document.cookie, ...Object.keys(localStorage), ...Object.keys(sessionStorage)].filter(Boolean));
  if (stored.length > 0) problems.push(`The browser keeps: ${stored.join(', ')}.`);
  await context.close();

  // Without its script, the button must still send nothing.
  const plain = await browser.newContext({ javaScriptEnabled: false });
  plain.on('request', (request) => asked.push(request.url()));
  problems.push(...(await tryForm(await plain.newPage(), address, asked)).filter((problem) => !problem.includes(refusal)));
  await plain.close();

  for (const url of new Set(asked)) if (!url.startsWith(`${address}/`)) problems.push(`It asks the internet for ${url}.`);
  return { links: links.size, pages: seen.size, problems };
}

/** What is wrong with the page that is open, on a phone and on a computer. */
async function lookOver(page: Page): Promise<string[]> {
  const problems: string[] = [];
  if (!(await page.getByText('Draft for review', { exact: true }).isVisible())) problems.push('It doesn’t say “Draft for review”.');
  for (const width of [360, 1280]) {
    await page.setViewportSize({ width, height: 740 });
    const { broken, fonts, sideways } = await page.evaluate(async () => {
      const pictures = [...document.images];
      for (const each of pictures) each.loading = 'eager';
      const shown = await Promise.all(pictures.map((each) => each.decode().then(() => '', () => each.currentSrc)));
      await document.fonts.ready;
      return {
        broken: shown.filter(Boolean),
        fonts: [...document.fonts].map(({ status }) => status),
        sideways: document.documentElement.scrollWidth > innerWidth,
      };
    });
    for (const picture of broken) problems.push(`A picture doesn’t show: ${picture}.`);
    if (fonts.length === 0 || fonts.some((status) => status !== 'loaded')) problems.push('Its font doesn’t load.');
    if (sideways) problems.push(`It scrolls sideways at ${width} px.`);
  }
  return problems;
}

/** Leaves the form empty first, then fills it in. */
async function tryForm(page: Page, address: string, asked: string[]): Promise<string[]> {
  const problems: string[] = [];
  await page.goto(`${address}/`, { waitUntil: 'networkidle' });
  // The pictures further down load as someone gets near them. All of them come first, so that what follows is the form's.
  await page.evaluate(() => {
    for (const each of document.images) each.loading = 'eager';
  });
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => Promise.all([...document.images].map((each) => each.decode().catch(() => {}))));
  const before = asked.length;
  const button = page.locator('form [type="submit"]');
  await button.click();
  const wrong = await page.locator('form :invalid:not(fieldset)').count();
  const marked = await page.locator('form [aria-invalid="true"]').count();
  if (wrong !== 6 || (marked !== 6 && marked !== 0)) problems.push(`An empty form marks ${marked} answers, and should mark 6.`);

  for (const [name, value] of Object.entries(typed)) await page.locator(`form [name="${name}"]`).fill(value);
  for (const name of ['age_confirmed', 'contact_consent']) await page.locator(`form [name="${name}"]`).check();
  await button.click();
  const says = page.getByText(refusal, { exact: true });
  await says.waitFor({ timeout: 2000 }).catch(() => problems.push(`The form doesn’t say “${refusal}”`));
  for (const url of asked.slice(before)) problems.push(`The form asks for ${url}.`);
  if (page.url() !== `${address}/`) problems.push(`The form leaves for ${page.url()}.`);
  else if ((await page.locator('form [name="full_name"]').inputValue()) !== typed.full_name) problems.push('The form loses what someone typed.');
  return problems;
}
