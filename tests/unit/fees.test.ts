import { describe, expect, test } from 'vitest';
import { duration, inr, rakeOn, rakeExample, seatFee, sessionRows } from '../../src/lib/fees.ts';

const seat = { amount: 650, minutes: 45 };
const room = { percent: 5, cap: 5000, pot: 50_000 };

describe('the checks given in section 22 of the brief', () => {
  test.each([
    [45, 650],
    [46, 1300],
    [180, 2600],
    [270, 3900],
  ])('%i minutes costs %i', (minutes, fee) => {
    expect(seatFee(minutes, seat)).toBe(fee);
  });

  test('a 5% rake stops at the cap', () => {
    expect(rakeOn(50_000, room)).toBe(2500);
    expect(rakeOn(250_000, room)).toBe(5000);
  });

  test('money is grouped the Indian way', () => {
    expect(inr(250_000)).toBe('₹2,50,000');
  });
});

test('the session table is the one in section 6 of the brief', () => {
  expect(sessionRows(seat)).toEqual([
    { time: '45 min', blocks: 1, fee: '₹650' },
    { time: '1 hour 30 min', blocks: 2, fee: '₹1,300' },
    { time: '3 hours', blocks: 4, fee: '₹2,600' },
    { time: '4 hours 30 min', blocks: 6, fee: '₹3,900' },
  ]);
});

test('the example with a pot has the numbers from section 6 of the brief', () => {
  expect(rakeExample(room)).toEqual({ here: '₹0', elsewhere: '₹2,500' });
});

test('both follow the settings (T15)', () => {
  expect(sessionRows({ amount: 900, minutes: 60 }).map(({ time, fee }) => `${time} ${fee}`)).toEqual([
    '1 hour ₹900',
    '2 hours ₹1,800',
    '4 hours ₹3,600',
    '6 hours ₹5,400',
  ]);
  expect(rakeExample({ percent: 4, cap: 9000, pot: 100_000 }).elsewhere).toBe('₹4,000');
  expect(rakeExample({ percent: 4, cap: 3000, pot: 100_000 }).elsewhere).toBe('₹3,000');
});

test.each([
  [1, '1 min'],
  [60, '1 hour'],
  [61, '1 hour 1 min'],
  [150, '2 hours 30 min'],
])('%i minutes reads "%s"', (minutes, words) => {
  expect(duration(minutes)).toBe(words);
});
