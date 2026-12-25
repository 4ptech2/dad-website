import type { Site } from './site-schema.ts';

type Seat = Pick<Site['seatFee'], 'amount' | 'minutes'>;
type OtherRoom = Site['rakeComparison'];

export const inr = (amount: number) => `₹${new Intl.NumberFormat('en-IN').format(amount)}`;

/** Every block of time that has started is charged in full: the default for open question 4. */
export const seatFee = (minutesPlayed: number, { amount, minutes }: Seat) => Math.ceil(minutesPlayed / minutes) * amount;

/** What a room that takes a share of each pot would keep. */
export const rakeOn = (pot: number, { percent, cap }: Pick<OtherRoom, 'percent' | 'cap'>) => Math.min((pot * percent) / 100, cap);

/** "What a session costs": one, two, four and six blocks of time. */
export const sessionRows = (seat: Seat) =>
  [1, 2, 4, 6].map((blocks) => {
    const minutes = blocks * seat.minutes;
    return { time: duration(minutes), fee: inr(seatFee(minutes, seat)) };
  });

/** "What comes out of a pot": nothing here, and a capped share elsewhere. */
export const rakeRows = (room: OtherRoom) =>
  room.pots.map((pot, i) => {
    const taken = rakeOn(pot, room);
    const andAbove = i === room.pots.length - 1 && taken === room.cap;
    return { pot: inr(pot) + (andAbove ? ' or more' : ''), here: inr(0), elsewhere: inr(taken) };
  });

export function duration(minutes: number): string {
  const count = (n: number, unit: string) => (n === 0 ? '' : `${n} ${unit}${n === 1 ? '' : 's'}`);
  return [count(Math.floor(minutes / 60), 'hour'), count(minutes % 60, 'minute')].filter(Boolean).join(' ');
}
