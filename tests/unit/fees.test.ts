import { describe, expect, test } from 'vitest';
import { duration, inr, rakeOn, rakeRows, seatFee, sessionRows } from '../../src/lib/fees.ts';

const seat = { amount: 650, minutes: 45 };
const room = { percent: 5, cap: 5000, pots: [10_000, 50_000, 100_000] };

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
    { time: '45 minutes', fee: '₹650' },
    { time: '1 hour 30 minutes', fee: '₹1,300' },
    { time: '3 hours', fee: '₹2,600' },
    { time: '4 hours 30 minutes', fee: '₹3,900' },
  ]);
});

test('the pot table is the one in section 6 of the brief', () => {
  expect(rakeRows(room)).toEqual([
    { pot: '₹10,000', here: '₹0', elsewhere: '₹500' },
    { pot: '₹50,000', here: '₹0', elsewhere: '₹2,500' },
    { pot: '₹1,00,000 or more', here: '₹0', elsewhere: '₹5,000' },
  ]);
});

test('both tables follow the settings (T15)', () => {
  expect(sessionRows({ amount: 900, minutes: 60 }).map(({ time, fee }) => `${time} ${fee}`)).toEqual([
    '1 hour ₹900',
    '2 hours ₹1,800',
    '4 hours ₹3,600',
    '6 hours ₹5,400',
  ]);
  // The last row only says "or more" when that pot is big enough to reach the cap.
  expect(rakeRows({ percent: 4, cap: 9000, pots: [1000, 100_000] }).map(({ pot, elsewhere }) => `${pot} ${elsewhere}`)).toEqual([
    '₹1,000 ₹40',
    '₹1,00,000 ₹4,000',
  ]);
});

test.each([
  [1, '1 minute'],
  [60, '1 hour'],
  [61, '1 hour 1 minute'],
  [150, '2 hours 30 minutes'],
])('%i minutes reads "%s"', (minutes, words) => {
  expect(duration(minutes)).toBe(words);
});
