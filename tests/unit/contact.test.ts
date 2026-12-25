import { expect, test } from 'vitest';
import { askLink, whatsappLink } from '../../src/lib/contact.ts';
import { readSite } from '../../src/lib/read-site.ts';
import { settings } from '../support/settings.ts';

const link = (changes: Record<string, unknown>) => askLink(readSite(settings(changes)).site!);

test('"Ask a question" opens an email', () => {
  expect(link({ 'contact.email': 'hello@example.com' })).toBe(
    'mailto:hello@example.com?subject=A%20question%20about%20Meridian%20Nine%20Mindsports',
  );
});

test('or WhatsApp, with a neutral message, but only when that is switched on', () => {
  const both = { 'contact.email': 'hello@example.com', 'contact.whatsapp': '910000000000' };
  expect(link(both)).toMatch(/^mailto:/);
  expect(link({ ...both, 'features.whatsapp': true })).toBe(
    'https://wa.me/910000000000?text=Hi%2C%20I%20have%20a%20question%20about%20Meridian%20Nine.',
  );
});

test('the WhatsApp button needs both the number and the switch', () => {
  const chat = (changes: Record<string, unknown>) => whatsappLink(readSite(settings(changes)).site!);
  expect(chat({ 'contact.whatsapp': '910000000000' })).toBeNull();
  expect(chat({ 'features.whatsapp': true })).toBeNull();
  expect(chat({ 'contact.whatsapp': '910000000000', 'features.whatsapp': true })).toMatch(/^https:\/\/wa\.me\/910000000000\?/);
});

test('and leads nowhere while there is no address', () => {
  expect(link({})).toBeNull();
});
