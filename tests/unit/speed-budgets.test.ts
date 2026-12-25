import { describe, expect, test } from 'vitest';
import { overBudget } from '../../scripts/speed-budgets.mjs';

/** Exactly on every limit in section 12 of the brief. */
const onTheLimit = {
  lcpSeconds: 2.0,
  cls: 0.05,
  tbtMs: 150,
  scriptKB: 30,
  totalKB: 400,
  heroKB: 90,
  performance: 95,
  accessibility: 100,
  bestPractices: 100,
  seo: 100,
};

test('a page exactly on every limit passes', () => {
  expect(overBudget(onTheLimit)).toEqual([]);
});

describe('a page just past one limit fails, and the message says which', () => {
  test.each([
    [{ lcpSeconds: 2.1 }, 'Largest Contentful Paint: 2.1 s, limit 2 s'],
    [{ cls: 0.06 }, 'Cumulative Layout Shift: 0.06, limit 0.05'],
    [{ tbtMs: 151 }, 'Total Blocking Time: 151 ms, limit 150 ms'],
    [{ scriptKB: 31 }, 'Our own JavaScript: 31 KB, limit 30 KB'],
    [{ totalKB: 401 }, 'Everything on first load: 401 KB, limit 400 KB'],
    [{ heroKB: 91 }, 'The first picture: 91 KB, limit 90 KB'],
    [{ performance: 94 }, 'Lighthouse performance: 94, at least 95'],
    [{ accessibility: 99 }, 'Lighthouse accessibility: 99, at least 100'],
    [{ bestPractices: 99 }, 'Lighthouse best practices: 99, at least 100'],
    [{ seo: 99 }, 'Lighthouse SEO: 99, at least 100'],
  ])('%j', (change, message) => {
    expect(overBudget({ ...onTheLimit, ...change })).toEqual([message]);
  });
});

test('a measurement that is missing fails, rather than passing unnoticed', () => {
  expect(overBudget({ ...onTheLimit, lcpSeconds: undefined })).toEqual([
    'Largest Contentful Paint: not measured, limit 2 s',
  ]);
});
