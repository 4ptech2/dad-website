import { readFileSync } from 'node:fs';
import { parseDocument } from 'yaml';

/** site.yaml as the brief first gave it: nothing approved, nothing filled in. */
const blank = readFileSync(new URL('../fixtures/site.yaml', import.meta.url), 'utf8');

/**
 * That file with some values changed, for example { mode: 'waitlist', 'contact.email': null }.
 * Tests use this copy, never src/content/site.yaml, so the owner can edit the real one freely.
 */
export function settings(changes: Record<string, unknown> = {}, original = blank): string {
  const file = parseDocument(original);
  for (const [path, value] of Object.entries(changes)) file.setIn(path.split('.'), value);
  return file.toString();
}

const approved = { by: 'Made-up approver', on: '2027-01-20' };

/** Everything "waitlist" needs. All of it is made up. */
export const readyForWaitlist = {
  mode: 'waitlist',
  website: 'https://club.example.com',
  'approvals.legalCopy': approved,
  'approvals.privacyNotice': approved,
  'approvals.rakeExample': approved,
  'contact.email': 'hello@example.com',
  'seatFee.taxText': 'made-up tax wording',
};

/** Every way to get in touch, and Meta's pixel. All of it is made up. */
export const withPixel = {
  ...readyForWaitlist,
  'contact.phone': '+91 98765 43210',
  'contact.whatsapp': '919876543210',
  'features.whatsapp': true,
  'features.metaPixel': true,
  'analytics.metaPixelId': '1234567890123456',
};

/** Cloudflare's visitor counts. The token is made up. */
export const withCounts = { ...readyForWaitlist, 'analytics.cloudflareToken': '0123456789abcdef0123456789abcdef' };

/** Where the club is, which stays private until it opens. All of it is made up. */
export const whereItIs = {
  'venue.address': '1 Made-up Street, Gurugram',
  'venue.mapUrl': 'https://example.com/map',
  'venue.hours': 'Every day, 3 am to 4 am',
};
export const givesItAway = /made-up street|example\.com\/map|3 am to 4 am|openingHours|LocalBusiness/i;

/** Everything "open" needs. All of it is made up. */
export const readyForOpen = { ...readyForWaitlist, ...whereItIs, mode: 'open', 'legal.dmRegistration': 'MADE-UP-001' };
