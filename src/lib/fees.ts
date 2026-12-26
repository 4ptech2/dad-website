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
    return { time: duration(minutes), blocks, fee: inr(seatFee(minutes, seat)) };
  });

/** "What comes out of a pot": nothing here, and a capped share elsewhere. */
export const rakeExample = (room: OtherRoom) => ({ here: inr(0), elsewhere: inr(rakeOn(room.pot, room)) });

/** The minutes are short, so that a row of prices fits beside its time on a phone. */
export function duration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  return [hours && `${hours} ${hours === 1 ? 'hour' : 'hours'}`, minutes % 60 && `${minutes % 60} min`].filter(Boolean).join(' ');
}
