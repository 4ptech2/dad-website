import { describe, expect, test } from 'vitest';
import { csvPhone, showPhone, toE164 } from '../../src/lib/phone.ts';

describe('every usual way of writing the same Indian number gives the same result (T3)', () => {
  test.each([
    '98765 43210',
    '+91-98765-43210',
    '09876543210',
    '9876543210',
    '919876543210',
    '0091 98765 43210',
    '+91 (98765) 43210',
    '98765.43210',
    '+91 098765 43210',
    ' 98765\u00a043210 ',
  ])('%s', (typed) => {
    expect(toE164(typed)).toBe('+919876543210');
  });
});

test.each([
  ['+44 7700 900123', '+447700900123'],
  ['00971 50 123 4567', '+971501234567'],
])('a number with another country code: %s', (typed, saved) => {
  expect(toE164(typed)).toBe(saved);
});

test.each(['12345', '', 'abc', '5876543210', '98765 4321', '98765 432101', '0124 456 7890', '+91 12345 67890', '7700 900123 x', '+0 12345678'])(
  '“%s” is refused',
  (typed) => {
    expect(toE164(typed)).toBeNull();
  },
);

test('for reading, a number is written in groups', () => {
  expect(showPhone('+919876543210')).toBe('+91 98765 43210');
  expect(showPhone('+447700900123')).toBe('+447700900123');
});

test('for a spreadsheet, a number has no plus, so it stays text', () => {
  expect(csvPhone('+919876543210')).toBe('91 98765 43210');
  expect(csvPhone('+447700900123')).toBe('447 700900123');
});
