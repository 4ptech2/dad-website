import { cp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { copyOf, copyProject, quietly } from '../support/build.ts';
import { standIn } from '../support/cloudflare.ts';
import { gitHubFor } from '../support/github.ts';
import { readyForWaitlist, settings } from '../support/settings.ts';
import { type Contexts, runWorkflow } from '../support/workflow.ts';

// The buttons "Pause the site" and "Put the site back up", with the real workflows, scripts and tools. Only GitHub
// and Cloudflare are made up. Each block below is one story. The stories run side by side, their steps in order.
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });
const inOrder = { concurrent: false };

type Site = Awaited<ReturnType<typeof makeSite>>;

async function makeSite(name: string) {
  const project = await copyProject(name, { 'src/content/site.yaml': settings(readyForWaitlist) });
  await cp('migrations', join(project, 'migrations'), { recursive: true });
  await rm(copyOf(`${name}-github`), { recursive: true, force: true });
  const github = gitHubFor(project, copyOf(`${name}-github`));
  const cloudflare = await standIn();
  const first = github.push('The first version');
  let newest = first;

  const press = (workflow: string, inputs?: Contexts['inputs']) =>
    runWorkflow(
      workflow,
      {
        github: { repository: 'made-up/site', sha: newest, token: 'made up' },
        vars: { CLOUDFLARE_ACCOUNT_ID: '0'.repeat(32), TURNSTILE_SITE_KEY: '0xMADE-UP' },
        secrets: { CLOUDFLARE_API_TOKEN: 'made up', TURNSTILE_SECRET_KEY: '0xMADE-UP' },
        inputs,
      },
      {
        folder: copyOf(`${name}-runner`),
        repository: github.repository,
        env: { ...quietly, PATH: `${github.programs}:${process.env.PATH}`, CLOUDFLARE_API_BASE_URL: cloudflare.url },
      },
    );

  return {
    github,
    cloudflare,
    first,
    press,
    /** Changes some files on main. Nothing checks them. */
    async change(files: Record<string, string>) {
      for (const [path, text] of Object.entries(files)) await writeFile(join(project, path), text);
      newest = github.push('A change');
    },
    /** What checks.yml does with the newest version once every check has passed. */
    publish: async () => Object.values(await press('publish.yml', { pause: false }))[0]!,
    front: () => cloudflare.online()?.pages['/index.html'],
  };
}

const notice = 'Our website is paused for now.';

describe.concurrent('a site whose newest version is broken', () => {
  let site: Site;
  beforeAll(async () => {
    site = await makeSite('pause');
    site.github.checksPassed(site.first);
    await site.change({
      'src/content/site.yaml': 'mode: waitlist\nthis is not: [readable',
      'src/views/home.astro': '--- this does not build',
      'astro.config.mjs': 'nor does this',
    });
  });
  afterAll(() => site.cloudflare.stop());

  test('can be paused, even while the database is down (T17)', inOrder, async () => {
    site.cloudflare.allowed = false;
    const { 'Keep it paused': keep, 'Show the notice': show } = await site.press('pause.yml');
    site.cloudflare.allowed = true;

    expect(keep!.result, keep!.log).toBe('success');
    expect(show!.result, show!.log).toBe('success');
    expect(site.front()).toContain(notice);
    // Not the fonts: they hold any letters by chance.
    const pages = Object.entries(site.cloudflare.online()!.pages).filter(([path]) => /\.(html|css|js)$/.test(path));
    expect(pages.length).toBeGreaterThan(3);
    expect(pages.map(([, text]) => text).join('\n')).not.toMatch(/poker|₹|seat fee/i);
    expect(site.cloudflare.online()!.note, 'Cloudflare’s own list of versions shows this').toBe('mode: paused');
  });

  test('stays paused, whatever is published after that', inOrder, async () => {
    await site.change({ 'src/content/site.yaml': settings(readyForWaitlist) });
    const asked = site.cloudflare.asked.length;
    const { result, log } = await site.publish();
    expect(result, 'nothing is wrong, so no red cross').toBe('success');
    expect(log).toContain('::notice title=Not published::The site is paused.');
    expect(site.cloudflare.asked.slice(asked)).toEqual([]);
  });

  test('stays paused until someone says that the lawyer agrees', inOrder, async () => {
    const { 'Put the site back up': resume } = await site.press('resume.yml', { agreed: false });
    expect(resume!.result).toBe('failure');
    expect(resume!.log).toContain('Tick the box');
    expect(site.github.tags()).toBe('paused');
  });

  test('stays paused, and says so, when GitHub won’t take the mark away', inOrder, async () => {
    const release = site.github.holdTags();
    const { 'Put the site back up': resume } = await site.press('resume.yml', { agreed: true });
    release();
    expect(resume!.result).toBe('failure');
    expect(site.github.changes().at(-1), 'the checks were not started').toBe('DELETE git/refs/tags/paused');
  });

  test('then the checks start, and once they pass the site is back', inOrder, async () => {
    const { 'Put the site back up': resume } = await site.press('resume.yml', { agreed: true });
    expect(resume!.result, resume!.log).toBe('success');
    expect(site.github.changes().slice(-2)).toEqual(['DELETE git/refs/tags/paused', 'POST actions/workflows/checks.yml/dispatches ref=main']);

    await site.change(Object.fromEntries(await Promise.all(['src/views/home.astro', 'astro.config.mjs'].map(async (path) => [path, await readFile(path, 'utf8')]))));
    const { result, log } = await site.publish();
    expect(result, log).toBe('success');
    expect(site.front()).toContain('poker');
    expect(site.cloudflare.online()!.note).toBe('mode: waitlist');
  });
});

describe.concurrent('a site that never passed the checks', () => {
  let site: Site;
  beforeAll(async () => {
    site = await makeSite('pause-new');
  });
  afterAll(() => site.cloudflare.stop());

  test('can be “put back up” although it isn’t paused', inOrder, async () => {
    const { 'Put the site back up': resume } = await site.press('resume.yml', { agreed: true });
    expect(resume!.result, resume!.log).toBe('success');
    expect(site.github.changes()).toEqual(['POST actions/workflows/checks.yml/dispatches ref=main']);
  });

  test('is paused from its newest version', inOrder, async () => {
    const { 'Show the notice': show } = await site.press('pause.yml');
    expect(show!.result, show!.log).toBe('success');
    expect(site.front()).toContain(notice);
  });

  test('can be paused twice', inOrder, async () => {
    const { 'Keep it paused': keep, 'Show the notice': show } = await site.press('pause.yml');
    expect([keep!.result, show!.result]).toEqual(['success', 'success']);
    expect(site.front()).toContain(notice);
  });
});
