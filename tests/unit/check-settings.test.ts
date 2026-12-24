import { describe, expect, test } from 'vitest';
import { runScript } from '../support/run-script.ts';
import { readyForOpen, readyForWaitlist, settings } from '../support/settings.ts';

const right = {
  TURNSTILE_SITE_KEY: '0x4AAAAAAAmade-up',
  TURNSTILE_SECRET_KEY: '0x4AAAAAAAmade-up-secret',
  ACCESS_TEAM_DOMAIN: 'made-up.cloudflareaccess.com',
  ACCESS_AUD: 'a'.repeat(64),
  OWNER_NOTIFY_EMAIL: 'owner@example.com',
};

const check = (site: Record<string, unknown>, environment: Record<string, string> = right) =>
  runScript('check-settings.mjs', { 'src/content/site.yaml': settings(site) }, environment);

test.each([
  ['waitlist', readyForWaitlist],
  ['open', readyForOpen],
])('with everything filled in, “%s” may be published', (_, site) => {
  const { status, stdout, stderr } = check(site);
  expect([status, stderr]).toEqual([0, '']);
  expect(stdout).toBe('Every setting the public site needs is there.\n');
});

describe.each([
  ['TURNSTILE_SITE_KEY', '1x00000000000000000000AA'],
  ['TURNSTILE_SECRET_KEY', '1x0000000000000000000000000000000AA'],
  ['ACCESS_TEAM_DOMAIN', 'https://made-up.cloudflareaccess.com'],
  ['ACCESS_AUD', 'made-up'],
  ['OWNER_NOTIFY_EMAIL', 'owner at example'],
])('%s', (name, wrong) => {
  test('stops the waitlist site when it is missing', () => {
    const { status, stderr } = check(readyForWaitlist, { ...right, [name]: '' });
    expect(status).toBe(1);
    expect(stderr).toContain(`  ${name} is missing.`);
    expect(stderr).toContain('docs/SETUP.md');
  });

  test('stops it when it can’t be right, without showing it', () => {
    const { status, stdout, stderr } = check(readyForWaitlist, { ...right, [name]: wrong, GITHUB_ACTIONS: 'true' });
    expect(status).toBe(1);
    expect(stderr).toContain(`  ${name} `);
    expect(stdout).toContain('::error title=A setting is not right::');
    expect(stdout + stderr).not.toContain(wrong);
  });
});

test.each(['locked', 'paused'])('nothing is needed while the site is “%s”', (mode) => {
  const { status, stdout } = check({ mode }, Object.fromEntries(Object.keys(right).map((name) => [name, ''])));
  expect(status).toBe(0);
  expect(stdout).toContain(`Not needed while the site is ${mode}. Before the waitlist opens:`);
  expect(stdout).toContain('  ACCESS_AUD is missing.');
});
