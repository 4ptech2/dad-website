import { describe, expect, test } from 'vitest';
import { runScript } from '../support/run-script.ts';
import { readyForOpen, readyForWaitlist, settings } from '../support/settings.ts';

const built = '.cloudflare/output/v1/workers/default/assets/';

function check(changes: Record<string, unknown>, pages: Record<string, string>, environment = {}) {
  const files = Object.entries(pages).map(([name, body]) => [built + name, name.endsWith('.html') ? `<!doctype html><body>${body}</body>` : body]);
  return runScript(
    'check-content.mjs',
    { 'src/content/site.yaml': settings(changes), ...Object.fromEntries(files) },
    environment,
  );
}

describe('in a public mode', () => {
  test('clean pages pass', () => {
    const { status, stdout } = check(readyForWaitlist, { 'index.html': '<h1>A private club</h1>', 'faq.html': '<h1>Questions</h1>' });
    expect(status).toBe(0);
    expect(stdout).toBe('The words on 2 pages are fine.\n');
  });

  test('every page with a problem is named, and the build fails (T23)', () => {
    const { status, stderr } = check(readyForWaitlist, {
      'index.html': '<h1>Play now</h1>',
      'faq.html': '<p>[[Q10]]</p>',
      'help/fees.html': '<p>A lucky seat</p>',
    });
    expect(status).toBe(1);
    expect(stderr).toBe(
      [
        'The pages can’t be published in "waitlist" mode yet:',
        '  /: “play now” is one of the phrases the site must not use.',
        '  /faq: An open question is still showing: [[Q10]]',
        '  /help/fees: “lucky” is one of the phrases the site must not use.',
        '',
      ].join('\n'),
    );
  });

  test('captions follow the same rules, also when a phrase is split between two of them', () => {
    const captions = (words: string) => ({ 'index.html': '<h1>A private club</h1>', '_astro/first-visit-v1.0a1b2c3d.vtt': `WEBVTT\n\n00:01.000 --> 00:02.000\n${words}\n` });
    expect(check(readyForWaitlist, captions('Take your seat.')).status).toBe(0);
    const { status, stderr } = check(readyForWaitlist, captions('Come and play\n\n00:02.000 --> 00:03.000\nnow, or win\nbig.'));
    expect(status).toBe(1);
    expect(stderr).toBe(
      [
        'The pages can’t be published in "waitlist" mode yet:',
        '  The captions of first-visit-v1: “win big” is one of the phrases the site must not use.',
        '  The captions of first-visit-v1: “play now” is one of the phrases the site must not use.',
        '',
      ].join('\n'),
    );
    expect(check({ ...readyForOpen, mode: 'waitlist' }, captions('Find us at 1 Made-up Street, Gurugram.')).status).toBe(1);
  });

  test('the address stops the waitlist site, and is fine once the club is open', () => {
    const page = { 'index.html': '<p>1 Made-up Street, Gurugram</p>' };
    expect(check({ ...readyForOpen, mode: 'waitlist' }, page).status).toBe(1);
    expect(check(readyForOpen, page).status).toBe(0);
  });

  test('no pages at all is a failure, not a pass', () => {
    const { status, stderr } = check(readyForWaitlist, {});
    expect(status).toBe(1);
    expect(stderr).toContain('No built pages were found');
  });

  test('on GitHub, the problem shows at the top of the run', () => {
    const { stdout } = check(readyForWaitlist, { 'index.html': '100% legal' }, { GITHUB_ACTIONS: 'true' });
    expect(stdout).toBe('::error title=/::“100%25 legal” is one of the phrases the site must not use.\n');
  });
});

describe('a draft of the whole site', () => {
  const draft = { SITE_BUILD: 'preview' };

  test('may show open questions, whatever the mode', () => {
    const { status, stdout } = check({ mode: 'locked' }, { 'index.html': '<p>A private club. [[Q7]]</p>' }, draft);
    expect(status).toBe(0);
    expect(stdout).toBe('The words on 1 page are fine. Open questions are allowed in a draft.\n');
  });

  test('may not use a banned phrase, so that a slip shows long before the site is public', () => {
    const { status, stderr } = check({ mode: 'locked' }, { 'index.html': 'Play now [[Q7]]' }, { SITE_BUILD: 'offline' });
    expect(status).toBe(1);
    expect(stderr).toBe('These words have to change:\n  /: “play now” is one of the phrases the site must not use.\n');
  });

  test('never holds up a pause', () => {
    expect(check({ mode: 'paused' }, { 'index.html': 'Play now' }, draft).status).toBe(0);
  });
});

test.each(['locked', 'paused'])('%s is never held up, whatever the pages say', (mode) => {
  const { status } = check({ mode }, { 'index.html': 'Play now [[Q7]]' });
  expect(status).toBe(0);
  expect(check({ mode }, {}).status).toBe(0);
});
