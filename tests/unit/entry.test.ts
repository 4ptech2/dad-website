import { describe, expect, test } from 'vitest';
import { checkEntry, checks, tidy } from '../../src/lib/entry.ts';

const correct = {
  full_name: 'Asha Example',
  phone: '98765 43210',
  email: 'asha@example.com',
  area: 'Sector 65',
  age_confirmed: 'yes',
  contact_consent: 'yes',
};
const check = (changes: Record<string, string | string[] | undefined> = {}, games: string[] = []) => {
  const form = new URLSearchParams();
  for (const [name, value] of Object.entries({ ...correct, ...changes })) {
    for (const each of [value ?? []].flat()) form.append(name, each);
  }
  return checkEntry(form, games);
};

test('a correct entry is tidied and ready to save', () => {
  expect(check({ full_name: '  Asha   Example ', email: ' Asha@Example.com ', area: 'Sector\t65' })).toEqual({
    errors: [],
    entry: {
      full_name: 'Asha Example',
      phone_e164: '+919876543210',
      email: 'asha@example.com',
      area: 'Sector 65',
      games: [],
      whatsapp_opt_in: false,
      notice_version: 'unknown',
      source: null,
      medium: null,
      campaign: null,
    },
  });
});

describe('each required answer, left out, is the only one marked (T2, T4)', () => {
  test.each(Object.keys(correct))('%s', (name) => {
    expect(check({ [name]: undefined })).toEqual({ entry: null, errors: [name] });
    expect(check({ [name]: '   ' })).toEqual({ entry: null, errors: [name] });
  });
});

test('several slips are listed in the order they stand on the page', () => {
  expect(check({ contact_consent: undefined, email: 'nope', full_name: 'A' }).errors).toEqual(['full_name', 'email', 'contact_consent']);
});

test('names may be in any script, and up to 80 characters', () => {
  for (const name of ['आशा शर्मा', 'José Ñandú', "O'Brien-Śmith", 'क्‍ष नाम', 'x'.repeat(80)]) expect(checks.full_name(name), name).toBe(true);
  for (const name of ['', 'A', 'x'.repeat(81)]) expect(checks.full_name(name), name).toBe(false);
});

test('an area is between 2 and 60 characters', () => {
  expect(checks.area('DLF Phase 5')).toBe(true);
  expect(checks.area('x')).toBe(false);
  expect(checks.area('x'.repeat(61))).toBe(false);
});

test.each(['asha@example.com', 'first.last+club@mail.example.co.in', 'a_b-c@sub.example.org', "o'neil@example.com"])('%s is an address', (email) => {
  expect(checks.email(email)).toBe(true);
});

test.each(['asha', 'asha@', '@example.com', 'asha@example', 'asha@example.', 'asha@.com', 'asha@exa mple.com', 'a@b@example.com', 'asha@example..com', 'asha,b@example.com', 'asha@example.c', `${'x'.repeat(110)}@example.com`])(
  '%s is not an address',
  (email) => {
    expect(checks.email(email)).toBe(false);
  },
);

test('invisible characters and line breaks can’t get in, and the joiners some scripts need stay', () => {
  expect(tidy('Asha\u202Eelpmaxe\u200B\r\nBcc: x\u0000')).toBe('Ashaelpmaxe Bcc: x');
  expect(tidy('क्\u200dष')).toBe('क्\u200dष');
});

test('only games on the club’s own list are kept, once each', () => {
  expect(check({ games: ['Chess', 'Roulette', 'Chess', 'Bridge'] }, ['Bridge', 'Chess']).entry?.games).toEqual(['Bridge', 'Chess']);
});

test('WhatsApp updates are on only when the box was ticked', () => {
  expect(check({ whatsapp_opt_in: 'yes' }).entry?.whatsapp_opt_in).toBe(true);
  expect(check({ whatsapp_opt_in: 'no' }).entry?.whatsapp_opt_in).toBe(false);
});

test('where someone came from is shortened, and left empty when it isn’t given', () => {
  const { entry } = check({ utm_source: ' instagram ', utm_medium: '', utm_campaign: 'x'.repeat(300) });
  expect(entry).toMatchObject({ source: 'instagram', medium: null, campaign: 'x'.repeat(100) });
});

test('the version of the privacy notice is kept only if it looks like one', () => {
  expect(check({ notice_version: '3' }).entry?.notice_version).toBe('3');
  expect(check({ notice_version: '<b>' }).entry?.notice_version).toBe('unknown');
});
