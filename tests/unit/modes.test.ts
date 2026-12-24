import { parse } from 'node-html-parser';
import { beforeAll, describe, expect, test } from 'vitest';
import { type Build, buildSite } from '../support/build.ts';
import { readyForOpen, readyForWaitlist, settings } from '../support/settings.ts';

/** The lines a visitor reads on a built page. */
function read(build: Build | undefined, page: string): string[] {
  const body = parse(build?.files[page] ?? '').querySelector('body');
  return (body?.structuredText ?? '').split('\n').map((line) => line.trim()).filter(Boolean);
}

const builds: Record<string, Build> = {};

beforeAll(async () => {
  const wanted = {
    'locked-blank': settings({ mode: 'locked' }),
    'locked-filled': settings({ ...readyForOpen, mode: 'locked' }),
    'paused-blank': settings({ mode: 'paused' }),
    'paused-filled': settings({ ...readyForOpen, mode: 'paused' }),
    'waitlist-blank': settings({ mode: 'waitlist' }),
    'waitlist-ready': settings(readyForWaitlist),
    'open-blank': settings({ mode: 'open' }),
  };
  await Promise.all(
    Object.entries(wanted).map(async ([name, siteYaml]) => {
      builds[name] = await buildSite(`unit-${name}`, siteYaml);
    }),
  );
}, 180_000);

describe('what visitors read', () => {
  test('locked, with no email yet', () => {
    expect(read(builds['locked-blank'], 'index.html')).toEqual([
      'Meridian Nine Mindsports',
      'Opening in Gurugram, April–May 2027.',
    ]);
  });

  test('locked, with an email', () => {
    expect(read(builds['locked-filled'], 'index.html')).toEqual([
      'Meridian Nine Mindsports',
      'Opening in Gurugram, April–May 2027.',
      'hello@example.com',
    ]);
  });

  test('paused, with no email: no offer to delete details that nobody could take up', () => {
    expect(read(builds['paused-blank'], 'index.html')).toEqual([
      'Meridian Nine Mindsports',
      'Our website is paused for now.',
    ]);
  });

  test('paused, with an email', () => {
    expect(read(builds['paused-filled'], 'index.html')).toEqual([
      'Meridian Nine Mindsports',
      'Our website is paused for now.',
      'If you’re on our waitlist, you can ask us to delete your details at any time:',
      'hello@example.com',
    ]);
  });

  test('a page that does not exist, with a way home', () => {
    expect(read(builds['locked-blank'], '404.html')).toEqual(['Page not found', 'Go to the home page']);
    expect(parse(builds['locked-blank']?.files['404.html'] ?? '').querySelector('a')?.getAttribute('href')).toBe('/');
  });
});

describe.each(['locked-blank', 'locked-filled', 'paused-blank', 'paused-filled'])('%s', (name) => {
  test('builds', () => {
    expect(builds[name]?.log).toContain('Complete!');
    expect(builds[name]?.ok).toBe(true);
  });

  test('asks search engines to stay away from every page', () => {
    const pages = Object.entries(builds[name]?.files ?? {}).filter(([path]) => path.endsWith('.html'));
    expect(pages.map(([path]) => path).sort()).toEqual(['404.html', 'index.html']);
    for (const [path, html] of pages) {
      const robots = parse(html).querySelector('meta[name="robots"]')?.getAttribute('content');
      expect(robots, path).toBe('noindex');
    }
  });

  test('mentions no poker, fees or form, even in the page source', () => {
    const everything = Object.values(builds[name]?.files ?? {}).join('\n');
    expect(everything).not.toBe('');
    expect(everything).not.toMatch(/poker|rummy|hold.em|blinds|buy-?in|\brake\b|\bfees?\b|₹|<form|<input/i);
  });

  test('keeps our own notes out of the page source', () => {
    for (const [path, text] of Object.entries(builds[name]?.files ?? {})) expect(text, path).not.toContain('<!--');
  });

  test('gives away nothing that was filled in early', () => {
    const everything = Object.values(builds[name]?.files ?? {}).join('\n');
    expect(everything).not.toBe('');
    expect(everything).not.toMatch(/made-up/i);
  });
});

describe('a public mode', () => {
  test('waitlist does not build without approvals', () => {
    expect(builds['waitlist-blank']?.ok).toBe(false);
    expect(builds['waitlist-blank']?.log).toContain('approvals.legalCopy: The lawyer has not approved the public copy.');
  });

  test('open does not build without a registration number, address, map and hours', () => {
    expect(builds['open-blank']?.ok).toBe(false);
    expect(builds['open-blank']?.log).toContain('legal.dmRegistration: No District Magistrate registration number.');
    expect(builds['open-blank']?.log).toContain('venue: Address, map link and hours are required.');
  });

  test('does not build before the full site exists, even with every approval', () => {
    expect(builds['waitlist-ready']?.ok).toBe(false);
    expect(builds['waitlist-ready']?.log).toContain('The full site is not built yet');
  });
});
