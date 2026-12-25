// The club's hours are one sentence in site.yaml, because people read them. Search engines want days and
// times instead, so this reads them from the sentence. When it can't, it says so and never guesses.

export type Hours = { days: string[]; opens: string; closes: string };

const week = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const time = String.raw`(noon|midnight|\d{1,2}(?::\d\d)? ?[ap]m|\d{1,2}:\d\d)`;
const line = new RegExp(`^(.+?),? ${time} ?(?:to|–|-) ?${time}$`, 'i');

/** "Monday to Friday, 9 am to 5 pm; Saturday, 10 am to 2 pm" as days and times, or null if it says anything else. */
export function openingHours(text: string): Hours[] | null {
  const hours = text.trim().replace(/\.$/, '').split(/; */).map(hoursOf);
  return hours.every((each) => each !== null) ? hours : null;
}

function hoursOf(text: string): Hours | null {
  const [, which = '', from = '', until = ''] = line.exec(text) ?? [];
  const [days, opens, closes] = [daysOf(which.toLowerCase()), timeOf(from.toLowerCase()), timeOf(until.toLowerCase())];
  return days && opens && closes && opens !== closes ? { days, opens, closes } : null;
}

function daysOf(text: string): string[] | null {
  if (text === 'every day' || text === 'daily') return week;
  const [first, last, ...others] = text.split(/ to |–|-/).map(dayNumber);
  if (first !== undefined && last !== undefined && others.length === 0) {
    // A range can run over the weekend, like Friday to Monday.
    return first < 0 || last < 0 ? null : Array.from({ length: ((last - first + 7) % 7) + 1 }, (_, i) => week[(first + i) % 7]!);
  }
  const named = text.split(/, | and /).map(dayNumber);
  return named.includes(-1) ? null : named.map((number) => week[number]!);
}

/** Monday is 0. Short names like "mon" count too. -1 is no day at all. */
const dayNumber = (name: string) => week.findIndex((day) => [day, day.slice(0, 3)].some((known) => known.toLowerCase() === name));

/** "2:30 pm" as "14:30". */
function timeOf(text: string): string | null {
  if (text === 'noon') return '12:00';
  if (text === 'midnight') return '00:00';
  const [, hour = '', minutes = '00', half] = /^(\d+)(?::(\d+))? ?([ap]m)?$/.exec(text) ?? [];
  const isHour = half ? Number(hour) >= 1 && Number(hour) <= 12 : hour !== '' && Number(hour) <= 23;
  if (!isHour || Number(minutes) > 59) return null;
  const onTheClock = half ? (Number(hour) % 12) + (half === 'pm' ? 12 : 0) : Number(hour);
  return `${String(onTheClock).padStart(2, '0')}:${minutes}`;
}
