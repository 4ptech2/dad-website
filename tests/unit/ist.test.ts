import { expect, test } from 'vitest';
import { dayAfter, istForSpreadsheet, istText, startOfDay } from '../../src/lib/ist.ts';

test('times are shown as they were in India', () => {
  expect(istText('2026-12-24T13:34:00.000Z')).toBe('24 Dec 2026, 19:04');
  expect(istText('2026-12-24T18:30:00.000Z')).toBe('25 Dec 2026, 00:00');
});

test('a spreadsheet gets a date it can sort', () => {
  expect(istForSpreadsheet('2026-12-24T18:30:00.000Z')).toBe('2026-12-25 00:00');
});

test('a day in India starts at 18:30 the evening before in UTC', () => {
  expect(startOfDay('2026-12-25')).toBe('2026-12-24T18:30:00.000Z');
  expect(dayAfter('2026-12-31')).toBe('2026-12-31T18:30:00.000Z');
});

test.each(['', 'yesterday', '2026-02-30', '2026-13-01', '24/12/2026'])('“%s” is not a day', (typed) => {
  expect(startOfDay(typed)).toBeNull();
  expect(dayAfter(typed)).toBeNull();
});
