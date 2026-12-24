// Times are stored in UTC and shown as they were in India, which has no summer time.
const OFFSET = 330 * 60_000;

const inIndia = (iso: string) => new Date(Date.parse(iso) + OFFSET).toISOString();

/** 24 Dec 2026, 19:04 */
export function istText(iso: string): string {
  const local = inIndia(iso);
  const date = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(local));
  return `${date}, ${local.slice(11, 16)}`;
}

/** 2026-12-24 19:04, which Excel and Google Sheets can sort. */
export const istForSpreadsheet = (iso: string) => inIndia(iso).slice(0, 16).replace('T', ' ');

/** When a day such as 2026-12-24 starts in India, or null if there is no such day. */
export function startOfDay(day: string): string | null {
  const midnight = /^\d{4}-\d{2}-\d{2}$/.test(day) ? Date.parse(`${day}T00:00:00Z`) : NaN;
  if (Number.isNaN(midnight) || !new Date(midnight).toISOString().startsWith(day)) return null;
  return new Date(midnight - OFFSET).toISOString();
}

/** When that day is over. */
export function dayAfter(day: string): string | null {
  const start = startOfDay(day);
  return start && new Date(Date.parse(start) + 86_400_000).toISOString();
}
