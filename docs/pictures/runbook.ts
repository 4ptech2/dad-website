// Makes the pictures in docs/RUNBOOK.md: sketches of GitHub's and Cloudflare's screens, and photographs of our own
// pages with made-up people. Run it again after changing the admin: node docs/pictures/runbook.ts
//
// The numbers are the steps in the runbook, so a step that moves there has to move here too.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium, type Locator, type Page } from '@playwright/test';
import sharp from 'sharp';
import { buildSite } from '../../tests/support/build.ts';
import { add } from '../../tests/support/people.ts';
import { readyForOpen, readyForWaitlist, settings } from '../../tests/support/settings.ts';
import { mediaAddress, withVideos } from '../../tests/support/videos.ts';
import { madeUp, signIn, startWorker } from '../../tests/support/worker.ts';

const width = 360;

/** Draws one ring around everything given, with the number of the step that uses it. */
const ring = (target: Locator, step: string) =>
  target.evaluateAll((elements, number) => {
    const boxes = elements.map((element) => element.getBoundingClientRect());
    const [left, top] = [Math.min(...boxes.map((box) => box.left)), Math.min(...boxes.map((box) => box.top))];
    const [width, height] = [Math.max(...boxes.map((box) => box.right)) - left, Math.max(...boxes.map((box) => box.bottom)) - top];
    const mark = document.body.appendChild(document.createElement('div'));
    Object.assign(mark.style, {
      position: 'absolute',
      zIndex: '9',
      boxSizing: 'border-box',
      left: `${left + scrollX - 6}px`,
      top: `${top + scrollY - 6}px`,
      width: `${width + 12}px`,
      height: `${height + 12}px`,
      border: '3px solid #d9480f',
      borderRadius: '9px',
    });
    const badge = mark.appendChild(document.createElement('b'));
    badge.textContent = number;
    Object.assign(badge.style, {
      position: 'absolute',
      [elements.length > 1 ? 'bottom' : 'top']: '-15px', // away from the line above, which is part of the step too
      right: '-11px',
      width: '24px',
      height: '24px',
      borderRadius: '50%',
      background: '#d9480f',
      color: '#fff',
      font: '700 14px/24px "Liberation Sans", Arial, sans-serif',
      textAlign: 'center',
    });
  }, step);

const save = (name: string, png: Buffer) =>
  sharp(png)
    .png({ palette: true, colours: 96, effort: 10 })
    .toFile(fileURLToPath(new URL(`${name}.png`, import.meta.url)));

/** Part of a page, from the top of one thing to the bottom of another. */
async function photograph(page: Page, from: Locator, to: Locator, space = 18) {
  const [first, last] = [await from.boundingBox(), await to.boundingBox()];
  if (!first || !last) throw new Error('Part of this picture isn’t on the page.');
  const top = Math.max(0, first.y + (await page.evaluate(() => scrollY)) - space);
  return page.screenshot({ fullPage: true, clip: { x: 0, y: top, width, height: last.y - first.y + last.height + 2 * space } });
}

const style = `
  * { box-sizing: border-box; margin: 0; }
  body { width: ${width}px; background: #fff; color: #1f2328; font: 14px/1.5 "Liberation Sans", Arial, sans-serif; }
  main { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; padding: 20px 18px 12px; }
  h1 { font-size: 20px; line-height: 1.3; }
  h2 { font-size: 15px; }
  .quiet { color: #59636e; }
  .blue { color: #0969da; }
  .code, code { font-family: "JetBrains Mono", monospace; font-size: 12.5px; }
  code { padding: 2px 5px; border-radius: 5px; background: #eaeef2; }
  .box { border: 1px solid #d1d9e0; border-radius: 8px; }
  .box > * { padding: 12px 14px; }
  .box > * + * { border-top: 1px solid #d1d9e0; }
  .band { background: #ddf4ff; }
  .button { display: inline-block; padding: 6px 14px; border: 1px solid #d1d9e0; border-radius: 6px; background: #f6f8fa; font-weight: 700; white-space: nowrap; }
  .green { border-color: #1a7f37; background: #1f883d; color: #fff; }
  .strong { border-color: #0051c3; background: #0051c3; color: #fff; }
  .field { display: block; padding: 6px 10px; border: 1px solid #d1d9e0; border-radius: 6px; }
  .stack { display: grid; gap: 12px; justify-items: start; }
  .apart { gap: 24px; }
  .stack > .field { justify-self: stretch; }
  .menu { width: 280px; margin: 0 14px 14px auto; padding: 14px; border: 1px solid #d1d9e0; border-radius: 10px; box-shadow: 0 6px 18px rgb(31 35 40 / 18%); }
  .box > .menu { border: 1px solid #d1d9e0; }
  .row { display: flex; gap: 12px; align-items: center; justify-content: space-between; }
  .lines { padding: 12px 0; overflow: hidden; line-height: 1.8; white-space: pre; }
  .lines span { display: inline-block; padding-right: 4px; }
  .lines i { display: inline-block; width: 40px; padding-right: 14px; color: #8b949e; font-style: normal; text-align: right; }
  .badge { display: inline-block; padding: 4px 12px; border-radius: 99px; background: #8250df; color: #fff; font-weight: 700; }
  .good { color: #1a7f37; font-weight: 700; }
  .bad { color: #cf222e; font-weight: 700; }
  .tag { display: inline-block; margin: 0 6px 6px 0; padding: 3px 10px; border-radius: 6px; background: #e8eef7; }
  .sketch { color: #59636e; font-size: 11.5px; }
  img { display: block; width: 100%; border-radius: 8px; }`;

const content = (name: string) => readFile(new URL(`../../src/content/${name}`, import.meta.url), 'utf8');
const siteYaml = await content('site.yaml');
const videosYaml = (await content('videos.yaml')).replace('seconds: null', 'seconds: 52').replace('show: false', 'show: true');

// A club that is open, with made-up details.
const [address, hours] = ['1 Made-up Street', 'Every day, 9 am to 5 pm'];
const opened = { ...readyForOpen, 'venue.address': address, 'venue.hours': hours };
const openYaml = siteYaml
  .replace('address: null', `address: "${address}"`)
  .replace('mapUrl: null', 'mapUrl: "https://maps.app…"')
  .replace('hours: null', `hours: "${hours}"`);

/** Some lines of a real file, the way GitHub shows them. Those that start with "setting", or a|b for two, get a ring. */
function lines(from: string, count: number, setting: string, step: string, file = siteYaml) {
  const all = file.split('\n');
  const start = all.findIndex((line) => line.startsWith(from));
  if (start < 0) throw new Error(`No line starts with ${from}`);
  return all
    .slice(start, start + count)
    .map((line, at) => {
      const text = line.replace(/ +#.*/, '');
      const marked = new RegExp(`^(${setting})`).test(text.trim()) ? `<span data-step="${step}">${text.trim()}</span>` : text.trim();
      return `<i>${start + at + 1}</i>${/^ */.exec(text)?.[0]}${marked}`;
    })
    .join('\n');
}

const runButton = '<span class="button" data-step="2">Run workflow &#9662;</span>';
const workflow = (name: string, file: string, menu: string) => `
  <div><h1>${name}</h1><span class="blue">${file}</span></div>
  <div class="box">
    <div class="band stack"><span>This workflow has a <code>workflow_dispatch</code> event trigger.</span>${runButton}</div>
    <div class="menu stack apart">
      <div class="stack"><span>Use workflow from</span><span class="button">Branch: main &#9662;</span></div>
      ${menu}
    </div>
  </div>`;

const sketches = {
  pause: workflow('Pause the site', 'pause.yml', '<span class="button green" data-step="3">Run workflow</span>'),

  resume: workflow(
    'Put the site back up',
    'resume.yml',
    `<label data-step="3"><input type="checkbox" checked> The lawyer agrees that the site can go back up</label>
     <span class="button green" data-step="4">Run workflow</span>`,
  ),

  edit: `
    <div class="row"><span>src / content / <b>site.yaml</b></span><span class="button green" data-step="3">Commit changes...</span></div>
    <div class="box"><div class="quiet">Edit</div><div class="lines code">${lines('seatFee:', 4, 'amount', '2')}</div></div>`,

  propose: `
    <h1>Propose changes</h1>
    <div class="stack"><b>Commit message</b><span class="field">Change the seat fee</span></div>
    <div class="stack apart">
      <label class="quiet"><input type="radio"> Commit directly to the <code>main</code> branch</label>
      <label data-step="3"><input type="radio" checked> Create a <b>new branch</b> for this commit and start a pull request</label>
      <span class="button green" data-step="4">Propose changes</span>
    </div>`,

  merge: `
    <h1>Change the seat fee <span class="quiet">#12</span></h1>
    <div class="box"><div><b>github-actions</b> <span class="quiet">commented</span></div><div class="stack">Preview, sign-in needed:<span class="blue" data-step="5">https://pr-12-meridian-nine…</span></div></div>
    <div class="box">
      <div><span class="good">&#10003; All checks have passed</span><br><span class="quiet">2 successful checks</span></div>
      <div><span class="button green" data-step="6">Merge pull request</span></div>
    </div>`,

  'video-upload': `
    <div><span class="blue">R2 Object Storage</span> / <b>meridian-nine-media</b></div>
    <div class="box">
      <div class="row"><b>Objects</b><span class="button strong" data-step="1">Upload</span></div>
      <div class="quiet">&#9633; &nbsp; Objects</div>
      <div>&#9633; &nbsp; <span class="blue">seat-fee-v1.mp4</span></div>
    </div>`,

  'video-files': `
    <h1>Add a video <span class="quiet">#14</span></h1>
    <div class="stack apart"><span class="quiet"><b>owner</b> wants to merge 1 commit into <code>main</code> from</span><code data-step="3">4ptech2-patch-1</code></div>
    <div class="box">
      <div class="row"><span>src / content / <b>videos</b></span><span class="button">Add file &#9662;</span></div>
      <div class="menu"><span data-step="4">Upload files</span></div>
      <div class="stack"><span>seat-fee-v1.jpg</span><span>seat-fee-v1.vtt</span><span class="button green">Commit changes</span></div>
    </div>`,

  access: `
    <h1>Edit policy</h1>
    <div class="stack"><b>Action</b><span class="field">Allow</span></div>
    <div class="box">
      <div><b>Include</b></div>
      <div class="stack"><span class="field">Emails</span><span data-step="2"><span class="tag">owner@example.com &#10005;</span><span class="tag">helper@example.com &#10005;</span></span></div>
    </div>
    <div><span class="button strong" data-step="3">Save</span></div>`,

  undo: `
    <h1>Change the seat fee <span class="quiet">#12</span></h1>
    <div><span class="badge">Merged</span></div>
    <div class="box">
      <div class="row"><span><b>owner</b> merged commit <code>1a2b3c4</code> into <code>main</code></span><span class="button" data-step="2">Revert</span></div>
      <div class="good">&#10003; 3 checks passed</div>
    </div>`,

  failed: `
    <span class="field quiet" data-step="1">github.com/…/actions/runs/123456789</span>
    <h1><span class="bad">&#10005;</span> Change the seat fee <span class="quiet">#57</span></h1>
    <div class="box">
      <div><span class="good">&#10003;</span> Checks</div>
      <div><span class="bad">&#10005; Publish / Publish</span></div>
    </div>
    <div class="box">
      <div><b>Annotations</b></div>
      <div data-step="2"><span class="bad">&#10005; The database is not ready</span><br><span class="quiet">Cloudflare didn’t answer.</span></div>
    </div>`,
};

/** Each sketch is a page of its own, no wider than a phone. */
async function draw(page: Page, name: string, body: string, note = 'A sketch. The real screen may look a little different.') {
  await page.setContent(`<!doctype html><meta charset="utf-8"><title>${name}</title><style>${style}</style><main>${body}<p class="sketch">${note}</p></main>`);
  await page.evaluate(() => document.fonts.ready);
  const steps = await page.locator('[data-step]').evaluateAll((all) => all.map((each) => each.getAttribute('data-step') ?? ''));
  for (const step of new Set(steps)) await ring(page.locator(`[data-step="${step}"]`), step);
  await save(name, await page.locator('body').screenshot());
}

// Our own drawing of a table stands in for the video's still picture.
const table = await sharp(fileURLToPath(new URL('../../src/assets/hero-phone-1170.avif', import.meta.url))).resize(1080, 1350, { position: 'right' }).jpeg().toBuffer();
const video = await withVideos([{ id: 'seat-fee', title: 'How the seat fee works', seconds: 52 }]);
const versions = {
  'pictures-waitlist': { yaml: settings({ ...readyForWaitlist, media: mediaAddress }), changes: { ...video, 'src/content/videos/seat-fee-v1.jpg': table } },
  'pictures-paused': { yaml: settings({ mode: 'paused', 'contact.email': 'hello@example.com' }), changes: {} },
  'pictures-open': { yaml: settings(opened), changes: {} },
};
await Promise.all(
  Object.entries(versions).map(async ([name, { yaml, changes }]) => {
    const { ok, log } = await buildSite(name, yaml, 'public', changes, madeUp);
    if (!ok) throw new Error(log);
  }),
);

const browser = await chromium.launch();
const newPage = async (headers: Record<string, string> = {}) => {
  const page = await browser.newPage({ viewport: { width, height: 700 }, deviceScaleFactor: 2, extraHTTPHeaders: headers });
  await page.route(({ hostname }) => !/^(localhost|127\.0\.0\.1)$/.test(hostname), (route) => route.abort());
  return page;
};

const paper = await newPage();
for (const [name, body] of Object.entries(sketches)) await draw(paper, name, body);

const paused = await startWorker('pictures-paused');
const notice = await newPage();
await notice.setViewportSize({ width, height: 520 });
await notice.goto(paused.url);
await notice.evaluate(() => document.fonts.ready);
await save('paused-site', await notice.screenshot());
await paused.stop();

const open = await startWorker('pictures-open');
const member = await newPage();
await member.goto(open.url);
await member.evaluate(() => document.fonts.ready);
const facts = member.locator('#room tr');
const place = await photograph(member, facts.nth(0), facts.nth(1), 6);
await draw(
  paper,
  'opening',
  `<div class="box"><div>src / content / <b>site.yaml</b></div><div class="lines code">${lines('venue:', 1, 'none', '2', openYaml)}\n${lines('  address:', 3, 'address|mapUrl|hours', '2', openYaml)}</div></div>
   <b>What the site shows once it is open:</b>
   <img alt="" src="data:image/png;base64,${place.toString('base64')}">`,
  'The first box is a sketch. The table is from the site. The address and hours are made up.',
);
await open.stop();

const site = await startWorker('pictures-waitlist');
const visitor = await newPage();
await visitor.goto(site.url);
await visitor.evaluate(() => document.fonts.ready);
const costs = visitor.locator('table[aria-labelledby="costs"]');
const prices = await photograph(visitor, costs, costs, 6);
await draw(
  paper,
  'price',
  `<div class="box"><div>src / content / <b>site.yaml</b></div><div class="lines code">${lines('seatFee:', 3, 'amount', '1')}</div></div>
   <b>What that one number changes on the page:</b>
   <img alt="" src="data:image/png;base64,${prices.toString('base64')}">`,
  'The first box is a sketch. The table is from the site.',
);

const slot = visitor.locator('#videos figure');
await slot.scrollIntoViewIfNeeded();
await visitor.waitForLoadState('networkidle');
const onTheSite = await photograph(visitor, slot, slot, 14);
await draw(
  paper,
  'video-show',
  `<div class="box"><div>src / content / <b>videos.yaml</b></div><div class="lines code">${lines('- id: seat-fee', 7, 's', '2', videosYaml)}</div></div>
   <b>How the video looks on the site:</b>
   <img alt="" src="data:image/png;base64,${onTheSite.toString('base64')}">`,
  'The first box is a sketch. The video’s place is from the site.',
);

await add(
  site.db,
  { full_name: 'Asha Example', phone_e164: '+447700900121', email: 'asha@example.com', area: 'Sector 65', created_at: '2026-12-22T13:34:00.000Z', status: 'contacted' },
  { full_name: 'Ben Sample', phone_e164: '+447700900123', email: 'ben@example.com', area: 'Golf Course Road', created_at: '2026-12-23T08:10:00.000Z' },
  { full_name: 'Chitra Placeholder', phone_e164: '+447700900124', email: 'chitra@example.com', area: 'DLF Phase 5', created_at: '2026-12-24T04:42:00.000Z' },
);
const admin = await newPage({ 'cf-access-jwt-assertion': await signIn() });
await admin.goto(`${site.url}/admin`);
await admin.evaluate(() => document.fonts.ready);
await ring(admin.getByText('Status, area and dates'), '2');
await ring(admin.getByRole('button', { name: 'Download for Excel' }), '3');
await save('export', await photograph(admin, admin.locator('h1'), admin.locator('[data-person]').last()));

await admin.goto(`${site.url}/admin`);
await admin.getByLabel('Name, phone or email').fill('asha');
await admin.getByRole('button', { name: 'Search' }).click();
await admin.getByText('Show the whole waitlist').waitFor();
await ring(admin.locator('.search'), '1');
await ring(admin.locator('[data-person] summary').first(), '2');
await save('find', await photograph(admin, admin.locator('h1'), admin.locator('[data-person]').last()));

await admin.goto(`${site.url}/admin`);
const asha = admin.locator('[data-person]', { hasText: 'Asha Example' });
await asha.locator('[data-name]').click();
const [correct, erase] = [asha.locator('details.more').first(), asha.locator('details.more').last()];
await correct.locator('summary').click();
await erase.locator('summary').click();
await ring(correct.getByRole('button', { name: 'Save the details' }), '3');
await ring(erase.getByRole('button', { name: 'Delete Asha Example' }), '4');
await save('person', await photograph(admin, correct, erase));

await site.stop();
await browser.close();
