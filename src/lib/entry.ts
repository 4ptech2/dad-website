import { toE164 } from './phone.ts';

// The rules for a waitlist entry, from section 8 of the brief. The browser uses them to help people
// while they type. The server uses the same ones again, because a browser can be bypassed.

/** Text on one line, without anything invisible. Joiners stay, because some Indian scripts need them. */
export const tidy = (text: string) =>
  text
    .normalize('NFC')
    .replace(/[\u200B\u202A-\u202E\u2060-\u2069\uFEFF]/g, '')
    .replace(/[\s\p{Cc}]+/gu, ' ')
    .trim();

const between = (least: number, most: number) => (text: string) => {
  const { length } = [...tidy(text)];
  return length >= least && length <= most;
};
const ticked = (value: string) => value === 'yes';

/** What people have to fill in, in the order it stands on the page, and what counts as filled in. */
export const checks = {
  full_name: between(2, 80),
  phone: (text: string) => toE164(text) !== null,
  email: (text: string) =>
    tidy(text).length <= 120 && /^[^\s@,;:<>()[\]\\"]+@([\p{L}\p{N}-]+\.)+[\p{L}\p{N}-]{2,}$/u.test(tidy(text)),
  area: between(2, 60),
  age_confirmed: ticked,
  contact_consent: ticked,
};

export type Field = keyof typeof checks;
export const fields = Object.keys(checks) as Field[];

export type Entry = {
  full_name: string;
  phone_e164: string;
  email: string;
  area: string;
  games: string[];
  whatsapp_opt_in: boolean;
  notice_version: string;
  source: string | null;
  medium: string | null;
  campaign: string | null;
};

/** Reads a sent form: either an entry that is ready to save, or the answers that need fixing. */
export function checkEntry(
  form: URLSearchParams,
  games: readonly string[],
): { entry: Entry; errors: [] } | { entry: null; errors: Field[] } {
  const get = (name: string) => form.get(name) ?? '';
  const errors = fields.filter((field) => !checks[field](get(field)));
  const phone = toE164(get('phone'));
  if (errors.length > 0 || !phone) return { entry: null, errors };

  const origin = (name: string) => tidy(get(name)).slice(0, 100) || null;
  const chosen = form.getAll('games');
  const version = get('notice_version');
  return {
    errors: [],
    entry: {
      full_name: tidy(get('full_name')),
      phone_e164: phone,
      email: tidy(get('email')).toLowerCase(),
      area: tidy(get('area')),
      games: games.filter((game) => chosen.includes(game)),
      whatsapp_opt_in: ticked(get('whatsapp_opt_in')),
      notice_version: /^\d{1,4}$/.test(version) ? version : 'unknown',
      source: origin('utm_source'),
      medium: origin('utm_medium'),
      campaign: origin('utm_campaign'),
    },
  };
}
