import { describe, expect, test } from 'vitest';
import { openingHours } from '../../src/lib/opening-hours.ts';

const week = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** Shorter to read in a test: days, from, until. */
const read = (text: string) => openingHours(text)?.map(({ days, opens, closes }) => [days, opens, closes]) ?? null;

describe('hours written as a sentence', () => {
  test.each([
    ['Every day, 9 am to 5 pm', [[week, '09:00', '17:00']]],
    ['Monday to Friday, 9 am to 5 pm; Saturday, 10 am to 2 pm', [[week.slice(0, 5), '09:00', '17:00'], [['Saturday'], '10:00', '14:00']]],
    ['Saturday and Sunday, noon to midnight.', [[['Saturday', 'Sunday'], '12:00', '00:00']]],
    ['Monday, Wednesday and Friday, 2:30 pm to 2 am', [[['Monday', 'Wednesday', 'Friday'], '14:30', '02:00']]],
    ['Friday to Monday, 12 pm to 12 am', [[['Friday', 'Saturday', 'Sunday', 'Monday'], '12:00', '00:00']]],
    ['Daily 14:00–02:00', [[week, '14:00', '02:00']]],
    ['mon-thu, 10am-6pm', [[week.slice(0, 4), '10:00', '18:00']]],
  ])('%s', (text, hours) => {
    expect(read(text)).toEqual(hours);
  });

  test.each([
    'By appointment',
    'Every day',
    '9 am to 5 pm',
    'Monday to Friday, 9 to 5',
    'Monday to Friday, 9 am to 5 pm; closed at weekends',
    'Every day, 25:00 to 26:00',
    'Every day, 13 pm to 2 am',
    'Every day, 9:75 am to 5 pm',
    'Someday, 9 am to 5 pm',
    'Every day, midnight to midnight',
    '',
  ])('nobody guesses what “%s” means', (text) => {
    expect(read(text)).toBeNull();
  });
});
