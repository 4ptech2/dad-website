import { expect, test } from 'vitest';
import { toCsv } from '../../src/lib/csv.ts';

test('starts with the mark that makes Excel read ₹ and accents properly, and ends each row the way Excel does', () => {
  expect(toCsv([['Name'], ['Zoë ₹650']])).toBe('\uFEFFName\r\nZoë ₹650\r\n');
});

test.each(['=1+1', '+1', '-1', '@cmd', '\t=1+1', '\r=1+1'])('a cell that starts like %j stays text and never runs (T12)', (cell) => {
  expect(toCsv([[cell]]).replace('\uFEFF', '').replace(/^"/, '').startsWith("'")).toBe(true);
});

test('commas, quotes and new lines stay inside their cell', () => {
  expect(toCsv([['a,b', 'say "hi"', 'one\ntwo', 'plain']])).toBe('\uFEFF"a,b","say ""hi""","one\ntwo",plain\r\n');
});

test('an empty value is an empty cell', () => {
  expect(toCsv([[null, undefined, '', 0]])).toBe('\uFEFF,,,0\r\n');
});
