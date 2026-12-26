import { spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { type IncomingMessage, request } from 'node:http';
import { connect } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';
import { makeAppFolder } from '../../offline/app-folder.ts';
import { checkFiles, checkServer, commandFor, hasPowerShell, ours, pack, unpack, withServer } from '../../offline/copy.ts';

const folders: string[] = [];
afterEach(() => folders.splice(0).forEach((folder) => rmSync(folder, { recursive: true })));

function emptyFolder() {
  const folder = mkdtempSync(join(tmpdir(), 'm9-'));
  folders.push(folder);
  return folder;
}

/** A small finished site, with other files put in, or taken out with null. */
function appFrom(changes: Record<string, string | null> = {}) {
  const folder = emptyFolder();
  const files = {
    'index.html': `<head><link rel="stylesheet" href="/_astro/home.css"><link rel="icon" href="/icon.svg"></head>
      <a class="x" href="/">Home</a> <a href="/faq">Questions</a> <a href="/faq#price">The price</a> <a href="#room">The room</a>
      <a href="tel:14416">Call</a> <a href="https://example.com/map">Map</a> <a href="mailto:hello@example.com">Write</a>
      <picture><source srcset="/_astro/room-1.avif 780w, /_astro/room-2.avif 1170w"><img src="/_astro/room.webp"></picture>
      <h2 id="room">The room</h2><script type="module" src="/_astro/form.js"></script>`,
    'faq.html': '<a href="/">Home</a> <a href="/#room">The room</a> <h2 id="price">The price</h2>',
    '404.html': '<h1>Page not found</h1><img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">',
    '_astro/home.css': '@font-face{src:url(/fonts/anek.woff2)format("woff2")}.a{background:url("/_astro/dots.svg")}.b{mask:url(#round)}.c{background:url(data:image/gif;base64,R0lGODlhAQABAAAAACw=)}',
    '_astro/form.js': 'import{a}from"./shared.js";a()',
    '_astro/shared.js': 'export const a=()=>{}',
    '_astro/pixel.js': 'load("https://connect.facebook.net/en_US/fbevents.js")',
    '_astro/room-1.avif': 'one',
    '_astro/room-2.avif': 'two',
    '_astro/room.webp': 'three',
    '_astro/dots.svg': '<svg xmlns="http://www.w3.org/2000/svg"/>',
    'fonts/anek.woff2': 'font',
    'fonts/anek-OFL.txt': 'The licence of the font',
    'icon.svg': '<svg xmlns="http://www.w3.org/2000/svg"/>',
    'robots.txt': 'made up',
    _headers: '/*\n  made-up: yes\n',
    ...changes,
  };
  for (const [name, content] of Object.entries(files)) {
    if (content === null) continue;
    mkdirSync(dirname(join(folder, 'site', name)), { recursive: true });
    writeFileSync(join(folder, 'site', name), content);
  }
  const app = join(folder, 'app');
  const { files: copied, problems } = makeAppFolder(join(folder, 'site'), app);
  return { app, copied, problems, read: (name: string) => readFileSync(join(app, name), 'utf8') };
}

describe('the folder that the offline copy serves', () => {
  test('has the pages and what they use, and nothing else', () => {
    const { copied, problems } = appFrom();
    expect(problems).toEqual([]);
    expect(copied).toEqual([
      '404.html',
      '_astro/dots.svg',
      '_astro/form.js',
      '_astro/home.css',
      '_astro/room-1.avif',
      '_astro/room-2.avif',
      '_astro/room.webp',
      '_astro/shared.js',
      'faq.html',
      'fonts/anek-OFL.txt', // a font has to travel with its licence
      'fonts/anek.woff2',
      'icon.svg',
      'index.html',
    ]);
  });

  test('has no font without its licence', () => {
    expect(appFrom({ 'fonts/anek-OFL.txt': null }).problems).toEqual(['fonts/anek.woff2 has no licence beside it. It should be called fonts/anek-OFL.txt.']);
  });

  test('has links that end in .html, because its small servers answer only the names of files', () => {
    const { read } = appFrom();
    expect(read('index.html')).toContain('<a class="x" href="/">Home</a> <a href="/faq.html">Questions</a> <a href="/faq.html#price">The price</a> <a href="#room">');
    expect(read('index.html')).toContain('<a href="tel:14416">Call</a> <a href="https://example.com/map">Map</a> <a href="mailto:hello@example.com">Write</a>');
    expect(read('faq.html')).toBe('<a href="/">Home</a> <a href="/#room">The room</a> <h2 id="price">The price</h2>');
  });
});

describe('it is not made when', () => {
  test.each([
    ['a link leads nowhere', { '404.html': '<a href="/nowhere">Go</a>' }, '404.html links to /nowhere, which isn’t in the copy.'],
    ['a link leads to a part that a page doesn’t have', { '404.html': '<a href="/faq#hours">Go</a>' }, '404.html links to /faq#hours, but that page has no part called “hours”.'],
    ['a link leads to a part that its own page doesn’t have', { '404.html': '<a href="#top">Go</a>' }, '404.html links to #top, but that page has no part called “top”.'],
    ['a link is written in some other way', { '404.html': '<a href="faq">Go</a>' }, '404.html links to faq, which isn’t in the copy.'],
    ['a file is missing', { '_astro/room-2.avif': null }, 'index.html needs /_astro/room-2.avif, which the finished site doesn’t have.'],
    ['a script needs a missing file', { '_astro/shared.js': null }, '_astro/form.js needs ./shared.js, which the finished site doesn’t have.'],
    ['a page loads something from the internet', { '404.html': '<img src="https://example.com/a.png">' }, '404.html needs https://example.com/a.png, which is on the internet.'],
    ['a page loads it without saying how', { '404.html': '<script src="//example.com/a.js"></script>' }, '404.html needs //example.com/a.js, which is on the internet.'],
    ['a style loads something from the internet', { '_astro/home.css': '@import "https://example.com/a.css";' }, '_astro/home.css needs https://example.com/a.css, which is on the internet.'],
    ['a script knows an address on the internet', { '_astro/shared.js': 'fetch("https://example.com/count")' }, '_astro/shared.js needs https://example.com/count, which is on the internet.'],
    ['a form could send what someone types', { '404.html': '<form method="post" action="/api/waitlist"></form>' }, '404.html has a form that sends what people type to /api/waitlist.'],
    ['a form could send it to its own page', { '404.html': '<form></form>' }, '404.html has a form that sends what people type to its own page.'],
  ])('%s', (_, changes, problem) => {
    expect(appFrom(changes).problems).toEqual([problem]);
  });

  test('there are no pages at all', () => {
    expect(appFrom({ 'index.html': null, 'faq.html': null, '404.html': null }).problems).toEqual(['The finished site has no index.html.']);
  });

  test('everything that is wrong is named, not only the first thing', () => {
    expect(appFrom({ '404.html': '<a href="/nowhere">Go</a><img src="/gone.png">' }).problems).toHaveLength(2);
  });
});

/** The small site as a finished zip, unpacked again. */
function unpacked(copy = ours) {
  const zip = pack(appFrom().app, emptyFolder(), { version: 3, date: '05-01-2027' }, copy);
  return { zip, folder: unpack(zip, emptyFolder()) };
}

describe('the zip', () => {
  test('says which version it is and when it was made, and always unpacks into the same folder', () => {
    const { zip, folder } = unpacked();
    expect(zip.split('/').pop()).toBe('MeridianNineMindsports-Offline-v3-05-01-2027.zip');
    expect(folder.split('/').pop()).toBe('MeridianNineMindsports-Offline');
  });

  test('has what it should', () => {
    expect(checkFiles(unpacked().folder)).toEqual([]);
  });

  const start = 'Start Meridian Nine Mindsports (Windows).bat';
  const change = (file: string, from: string, to: string) => (folder: string) => {
    const text = readFileSync(join(folder, file), 'latin1');
    expect(text).toContain(from);
    writeFileSync(join(folder, file), text.replace(from, to), 'latin1');
  };
  test.each<[string, (folder: string) => void, RegExp]>([
    ['a file too many', (folder) => writeFileSync(join(folder, 'README.txt'), 'Hello'), /shouldn’t have: README\.txt/],
    ['Cloudflare’s own file', (folder) => writeFileSync(join(folder, 'app/_headers'), ''), /shouldn’t have: app\/_headers/],
    ['a missing server', (folder) => rmSync(join(folder, 'server/serve.ps1')), /is missing: server\/serve\.ps1/],
    ['a launcher with another name', (folder) => renameSync(join(folder, start), join(folder, 'Start.bat')), /is missing: Start Meridian Nine Mindsports/],
    ['a line that old Windows can’t read', change(start, '\r\n', '\n'), /line endings/],
    ['a launcher that doesn’t say where the app is', change(start, ' "%CD%\\app"', ''), /doesn’t pass the app folder/],
    ['another port', change('server/serve.py', '5190', '5191'), /serve\.py.*port 5190/],
    ['a PowerShell server that looks for the folder by itself', change('server/serve.ps1', 'param([string]$AppFolder)', ''), /param\(\[string\]\$AppFolder\)/],
    ['a PowerShell server that can end in a red error', change('server/serve.ps1', 'function Open-Browser', 'function Open'), /Open-Browser/],
    ['a kind of file that a server doesn’t know', (folder) => writeFileSync(join(folder, 'app/menu.pdf'), ''), /doesn’t know \.pdf/],
    ['a kind of file that only one server doesn’t know', change('server/serve.ps1', "'.avif'", "'.none'"), /serve\.ps1.*\.avif/],
    ['a kind of file that a server calls something else', change('server/serve.ps1', "'image/avif'", "'image/png'"), /serve\.ps1 should call \.avif files image\/avif/],
    ['a name left over from the recipe', (folder) => appendFileSync(join(folder, 'server/serve.py'), '# MyApp'), /MyApp/],
  ])('is not handed over with %s', (_, tamper, problem) => {
    const { folder } = unpacked();
    tamper(folder);
    expect(checkFiles(folder).join('\n')).toMatch(problem);
  });

  test.each([
    [{ version: 0, date: '05-01-2027' }, /--version/],
    [{ version: 3, date: '2027-01-05' }, /--date/],
  ])('is not made for %o', (when, problem) => {
    expect(() => pack(appFrom().app, emptyFolder(), when)).toThrow(problem);
  });
});

describe.each([
  ['serve.mjs', { ...ours, port: 5196 }],
  ['serve.py', { ...ours, port: 5197 }],
  ['serve.ps1', { ...ours, port: 5198 }],
] as const)('the small server in %s', (server, copy) => {
  // The owner's PC uses this one. GitHub's computers have PowerShell, so there it always has to run.
  const missing = server === 'serve.ps1' && !process.env.CI && !hasPowerShell();

  test.skipIf(missing)('gives every file as it is and nothing else, also while another connection stays silent', async () => {
    const { folder } = unpacked(copy);
    await withServer(folder, server, copy, async (address) => {
      // Browsers open connections before they need them. One of those must not hold up the page.
      const silent = connect(copy.port, 'localhost');
      await once(silent, 'connect');
      expect(await checkServer(address, folder)).toEqual([]);
      silent.destroy();

      // fetch() would tidy these addresses up before asking.
      for (const path of ['/../server/serve.mjs', '/..%2fserver%2fserve.mjs']) {
        const [answer] = (await once(request({ host: 'localhost', port: copy.port, path }).end(), 'response')) as [IncomingMessage];
        expect(answer.resume().statusCode, path).toBe(404);
      }
    });
  });

  test.skipIf(missing)('says so when its port is already in use', async () => {
    const { folder } = unpacked(copy);
    await withServer(folder, server, copy, async () => {
      const { status, stdout } = spawnSync(...commandFor(folder, server), { encoding: 'utf8', timeout: 10_000 });
      expect([status, stdout.trim()]).toEqual([1, `Port ${copy.port} is busy. ${copy.name} may already be running: open http://localhost:${copy.port}/ in your browser.`]);
    });
  });
});
