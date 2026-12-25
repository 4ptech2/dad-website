import { describe, expect, test } from 'vitest';
import { readCaptions } from '../../src/lib/captions.ts';
import { captions } from '../support/videos.ts';

test('gives the words, and the second at which the last of them leave', () => {
  expect(readCaptions(captions)).toEqual({ words: 'You pay for time at the table. Nothing comes out of the pot.', end: 2, slip: null });
});

test('understands names, notes, hours, places on the screen and files saved by Windows', () => {
  const file = [
    '\uFEFFWEBVTT - Made up',
    '',
    'NOTE',
    'Only for people who edit this file.',
    '',
    'first',
    '01:00:00.250 --> 01:00:02.500 line:80% align:start',
    'One seat',
    'costs ₹650.',
    '',
  ].join('\r\n');
  expect(readCaptions(file)).toEqual({ words: 'One seat costs ₹650.', end: 3602.5, slip: null });
});

describe('says where a slip is, and what to do', () => {
  const start = 'WEBVTT\n\n';
  const times = 'Write the times like 00:01.500 --> 00:04.000, with a dot before the last three digits.';
  test.each([
    ['another kind of captions file', '1\n00:00:01,000 --> 00:00:02,000\nHello\n', 1, 'The first line should be WEBVTT. If this was an .srt file, ask for the captions as a .vtt file.'],
    ['an empty file', '', 1, 'The first line should be WEBVTT. If this was an .srt file, ask for the captions as a .vtt file.'],
    ['times written with a comma', `${start}00:01,500 --> 00:04,000\nHello\n`, 3, times],
    ['a time that is missing', `${start}00:01.500 -->\nHello\n`, 3, times],
    ['times that can’t be', `${start}00:75.000 --> 01:80.000\nHello\n`, 3, times],
    ['words that end before they start', `${start}00:04.000 --> 00:01.500\nHello\n`, 3, 'These words would leave before they appear. Check the two times.'],
    ['times without words', `${start}00:01.500 --> 00:04.000\n\n`, 3, 'There are no words under this line.'],
    ['no captions at all', start, 1, 'There are no captions in this file yet.'],
  ])('%s', (_, file, line, message) => {
    expect(readCaptions(file).slip).toEqual({ line, message });
  });
});
