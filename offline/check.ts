// node offline/check.ts <zip>: checks a finished zip the way its owner will use it: unpacked, started, and opened in a browser.
// CHROME=<path> uses another Chromium, such as version 109, the oldest that the copy has to run in.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { checkFiles, checkServer, hasPowerShell, ours, unpack, withServer } from './copy.ts';
import { checkPages } from './pages.ts';

/** Prints a line for each check, and returns whether all of them passed. */
export async function checkZip(zip: string): Promise<boolean> {
  let good = true;
  const say = (what: string, problems: string[]) => {
    console.log([`${problems.length === 0 ? 'ok   ' : 'WRONG'} ${what}`, ...problems.map((problem) => `        ${problem}`)].join('\n'));
    good &&= problems.length === 0;
  };

  const place = mkdtempSync(join(tmpdir(), 'offline-'));
  try {
    const folder = unpack(resolve(zip), place);
    say('It has the files it should, with the right names, port and line endings', checkFiles(folder, ours));
    if (!good) return false;
    await withServer(folder, 'serve.py', ours, async (address) => say('The Python server gives every file as it is', await checkServer(address, folder)));
    if (hasPowerShell()) {
      const what = 'So does the PowerShell server, run without Windows and with only its slashes changed';
      await withServer(folder, 'serve.ps1', ours, async (address) => say(what, await checkServer(address, folder)));
    } else console.log('--    The PowerShell server, which the owner’s PC uses, was not run: PowerShell is not on this computer.');
    await withServer(folder, 'serve.mjs', ours, async (address) => {
      say('So does the Node.js server', await checkServer(address, folder));
      // Anything outside this computer goes to an address where nobody answers.
      const proxy = { server: 'http://127.0.0.1:9', bypass: 'localhost' };
      const browser = await chromium.launch({ proxy, executablePath: process.env.CHROME });
      const { pages, links, problems } = await checkPages(browser, address, folder);
      say(`In Chromium ${browser.version()}, ${pages} pages open through ${links} links, and the form sends and keeps nothing`, problems);
      await browser.close();
    });
    return good;
  } finally {
    rmSync(place, { recursive: true });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = (await checkZip(process.argv[2] ?? '')) ? 0 : 1;
