import { expect, test } from 'vitest';
import { runScript } from '../support/run-script.ts';
import { settings } from '../support/settings.ts';

const check = (siteYaml: string, environment = {}) =>
  runScript('check-site.mjs', { 'src/content/site.yaml': siteYaml }, environment);

test('a good file passes and says which mode it is in', () => {
  const { status, stdout } = check(settings({ mode: 'paused' }));
  expect(status).toBe(0);
  expect(stdout).toBe('src/content/site.yaml is fine. Mode: paused.\n');
});

test('hours that only people understand pass, with a hint for search engines', () => {
  const hours = (text: string | null, environment = {}) => check(settings({ 'venue.hours': text }), environment);
  const { status, stdout } = hours('By appointment', { GITHUB_ACTIONS: 'true' });
  expect(status).toBe(0);
  const hint = 'Visitors will see these hours, but search engines can’t read them. Write them like “Monday to Friday, 9 am to 5 pm; Saturday, 10 am to 2 pm”.';
  expect(stdout).toContain(`Line 14, venue.hours: ${hint}`);
  expect(stdout).toContain(`::warning file=src/content/site.yaml,line=14,title=venue.hours::${hint}`);

  for (const text of [null, 'Every day, 9 am to 5 pm']) expect(hours(text).stdout).toBe('src/content/site.yaml is fine. Mode: locked.\n');
});

test('a broken file fails and says why', () => {
  const { status, stderr } = check(settings({ mode: 'lockd' }));
  expect(status).toBe(1);
  expect(stderr).toContain('  Line 1, mode: This must be one of: locked, waitlist, open, paused.');
});

test('on GitHub, the broken line itself is marked on the pull request', () => {
  const { status, stdout } = check(settings({ mode: 'lockd' }), { GITHUB_ACTIONS: 'true' });
  expect(status).toBe(1);
  expect(stdout).toBe(
    '::error file=src/content/site.yaml,line=1,title=mode::This must be one of: locked, waitlist, open, paused.\n',
  );
});
