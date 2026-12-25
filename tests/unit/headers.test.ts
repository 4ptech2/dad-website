import { beforeAll, describe, expect, test } from 'vitest';
import { securityHeaders } from '../../src/lib/headers.ts';
import { readSite } from '../../src/lib/read-site.ts';
import type { Build as Kind } from '../../src/lib/which-pages.ts';
import { type Build, buildSite } from '../support/build.ts';
import { readyForWaitlist, settings, withCounts, withPixel } from '../support/settings.ts';
import { mediaAddress } from '../support/videos.ts';

const headers = (changes: Record<string, unknown>, build: Kind = 'public') => securityHeaders(readSite(settings(changes)).site!, build);

/** The security policy as { 'script-src': ["'self'"], … }. */
const policy = (changes: Record<string, unknown>, build?: Kind) =>
  Object.fromEntries(
    headers(changes, build)['Content-Security-Policy']!.split('; ').map((part) => {
      const [name, ...sources] = part.split(' ');
      return [name, sources];
    }),
  );
/** Every address in it. */
const others = (changes: Record<string, unknown>, build?: Kind) =>
  [...new Set(Object.values(policy(changes, build)).flat().filter((source) => source!.includes('.')))].sort();

test('the headers from section 15 of the brief', () => {
  expect(headers({})).toMatchObject({
    'Strict-Transport-Security': 'max-age=31536000',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  });
});

describe('the security policy', () => {
  test('starts from nothing, and lets no other site show this one inside itself', () => {
    for (const mode of ['locked', 'paused']) {
      expect(policy({ mode })).toMatchObject({ 'default-src': ["'none'"], 'frame-ancestors': ["'none'"], 'base-uri': ["'none'"] });
    }
    expect(policy(readyForWaitlist)).toMatchObject({ 'default-src': ["'none'"], 'frame-ancestors': ["'none'"], 'base-uri': ["'none'"] });
  });

  test('allows only our own files while the site is locked or paused', () => {
    expect(others({ mode: 'locked' })).toEqual([]);
    expect(others({ mode: 'paused' })).toEqual([]);
    // "data:" is for the blank icon that these screens have in the browser's tab.
    expect(policy({ mode: 'locked' })['img-src']).toEqual(["'self'", 'data:']);
    expect(policy({ mode: 'paused' })['img-src']).toEqual(["'self'", 'data:']);
  });

  test('adds the bot check once there is a form', () => {
    expect(others(readyForWaitlist)).toEqual(['https://challenges.cloudflare.com']);
    expect(others({}, 'preview')).toEqual(['https://challenges.cloudflare.com']);
    expect(policy(readyForWaitlist)).toMatchObject({
      'script-src': ["'self'", 'https://challenges.cloudflare.com'],
      'frame-src': ['https://challenges.cloudflare.com'],
    });
  });

  test('adds Meta’s two addresses only when the pixel is on, and never for a draft', () => {
    expect(others(withPixel)).toEqual(['https://challenges.cloudflare.com', 'https://connect.facebook.net', 'https://www.facebook.com']);
    expect(others(withPixel, 'preview')).toEqual(['https://challenges.cloudflare.com']);
    expect(others({ ...withPixel, mode: 'paused' })).toEqual([]);
    expect(others({ ...readyForWaitlist, 'analytics.metaPixelId': '1234567890123456' })).toEqual(['https://challenges.cloudflare.com']);
  });

  test('adds Cloudflare’s two addresses only when visitors are counted, and never for a draft', () => {
    expect(policy(withCounts)).toMatchObject({
      'script-src': ["'self'", 'https://challenges.cloudflare.com', 'https://static.cloudflareinsights.com'],
      'connect-src': ["'self'", 'https://cloudflareinsights.com'],
    });
    expect(others(withCounts, 'preview')).toEqual(['https://challenges.cloudflare.com']);
    expect(others({ ...withCounts, mode: 'paused' })).toEqual([]);
  });

  test('adds the address of the videos only once there is one, and captions only from this site', () => {
    const withVideos = { ...readyForWaitlist, media: mediaAddress };
    expect(policy(withVideos)['media-src']).toEqual(["'self'", mediaAddress]);
    expect(policy({ media: mediaAddress }, 'preview')['media-src']).toEqual(["'self'", mediaAddress]);
    for (const without of [readyForWaitlist, { ...withVideos, 'features.videos': false }, { ...withVideos, mode: 'locked' }, { ...withVideos, mode: 'paused' }]) {
      expect(policy(without)).not.toHaveProperty('media-src');
    }
  });

  test('never allows code or styles written into a page', () => {
    expect(headers(withPixel)['Content-Security-Policy']).not.toMatch(/unsafe|data:|\*/);
  });
});

describe('the file that Cloudflare reads them from', () => {
  const builds: Record<string, Build> = {};
  beforeAll(async () => {
    await Promise.all(
      Object.entries({ locked: settings(), waitlist: settings(readyForWaitlist) }).map(async ([name, siteYaml]) => {
        builds[name] = await buildSite(`headers-${name}`, siteYaml);
      }),
    );
  }, 120_000);

  test.each(['locked', 'waitlist'])('covers every page and file of a %s site', (name) => {
    const file = builds[name]?.files._headers ?? builds[name]?.log;
    const changes = name === 'locked' ? {} : readyForWaitlist;
    const lines = Object.entries(headers(changes)).map(([header, value]) => `  ${header}: ${value}`);
    expect(file).toContain(['/*', ...lines, ''].join('\n'));
  });

  test('still lets browsers keep styles, scripts and pictures, whose names change with them', () => {
    expect(builds.waitlist?.files._headers).toContain('/_astro/*\n  Cache-Control: public, max-age=31536000, immutable\n');
  });
});
