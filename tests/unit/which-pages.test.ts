import { describe, expect, test } from 'vitest';
import { pagesFor, stageOf } from '../../src/lib/which-pages.ts';

const paths = (...given: Parameters<typeof pagesFor>) => pagesFor(...given).map(({ path }) => path).sort();
const everything = ['/', '/faq', '/legal', '/privacy', '/responsible-play', '/terms'];

describe('the public site', () => {
  test('has one screen while locked', () => {
    expect(pagesFor('locked', 'public')).toEqual([{ path: '/', view: 'holding' }]);
  });

  test('keeps only the privacy notice up while paused', () => {
    expect(pagesFor('paused', 'public')).toEqual([
      { path: '/', view: 'holding' },
      { path: '/privacy', view: 'privacy' },
    ]);
  });

  test.each(['waitlist', 'open'] as const)('has every page in %s mode', (mode) => {
    expect(paths(mode, 'public')).toEqual(everything);
    expect(pagesFor(mode, 'public')).toContainEqual({ path: '/', view: 'home' });
  });
});

describe('the versions only the club sees', () => {
  test.each(['preview', 'offline'] as const)('%s has every page, whatever the mode', (build) => {
    for (const mode of ['locked', 'waitlist', 'open', 'paused'] as const) {
      expect(paths(mode, build), mode).toEqual(everything);
      expect(pagesFor(mode, build), mode).toContainEqual({ path: '/', view: 'home' });
    }
  });
});

test('pages talk about the waitlist until the club is open', () => {
  expect(stageOf('locked')).toBe('waitlist');
  expect(stageOf('paused')).toBe('waitlist');
  expect(stageOf('waitlist')).toBe('waitlist');
  expect(stageOf('open')).toBe('open');
});
