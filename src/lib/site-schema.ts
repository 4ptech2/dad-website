import { z } from 'astro/zod';

// The date has to be a real one. On its own, z.coerce.date() turns a date left blank into
// 1 January 1970, which would count as an approval.
const approval = z
  .object({ by: z.string().min(2), on: z.iso.date().pipe(z.coerce.date()) })
  .nullable();

/** How many days or months. */
const length = z.number().int().positive();

const webAddress = z.string().regex(/^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+$/, 'Write the address like https://example.com, with nothing after it.');

/** Brackets and quotes would end the link early on the page. The short link that Google Maps gives has none. */
const mapLink = z.string().regex(/^https:\/\/[^\s"'<>()]+$/, 'Paste the link that Google Maps gives you under Share. It starts with https://.');

export const siteSchema = z
  .object({
    mode: z.enum(['locked', 'waitlist', 'open', 'paused']),
    name: z.string(),
    legalName: z.string(),
    openingText: z.string(),
    website: webAddress.nullable(),
    media: webAddress.nullable(),
    venue: z.object({
      tables: z.number().int(),
      sizeText: z.string(),
      areaText: z.string(),
      address: z.string().nullable(),
      mapUrl: mapLink.nullable(),
      hours: z.string().nullable(),
    }),
    contact: z.object({
      email: z.email().nullable(),
      person: z.string().nullable(),
      phone: z.string().nullable(),
      whatsapp: z.string().regex(/^\d{11,15}$/, 'Use digits only, with 91 in front.').nullable(),
    }),
    game: z.object({ name: z.string(), blinds: z.string(), buyIn: z.number(), others: z.array(z.string()) }),
    seatFee: z.object({ amount: z.number(), minutes: z.number(), taxText: z.string().nullable() }),
    rakeComparison: z.object({ percent: z.number(), cap: z.number(), pots: z.array(z.number()).min(1) }),
    keep: z.object({ uncheckedDays: length, declinedDays: length, othersMonths: length, recordMonths: length }),
    features: z.object({
      m9: z.boolean(),
      rakeExample: z.boolean(),
      videos: z.boolean(),
      whatsapp: z.boolean(),
      metaPixel: z.boolean(),
    }),
    approvals: z.object({ legalCopy: approval, privacyNotice: approval, rakeExample: approval, m9: approval }),
    legal: z.object({
      llpin: z.string().nullable(),
      registeredOffice: z.string().nullable(),
      dmRegistration: z.string().nullable(),
    }),
    analytics: z.object({
      metaPixelId: z.string().regex(/^\d{10,20}$/, 'Use digits only, between 10 and 20 of them.').nullable(),
      cloudflareToken: z.string().regex(/^[0-9a-f]{32}$/, 'Copy the whole token. It has 32 letters and digits.').nullable(),
    }),
  })
  .superRefine((s, ctx) => {
    const need = (ok: unknown, path: string[], message: string) => {
      if (!ok) ctx.addIssue({ code: 'custom', path, message });
    };
    // "locked" and "paused" must always build, so nothing below may block them.
    if (s.mode === 'locked' || s.mode === 'paused') return;

    need(s.website, ['website'], 'The site needs to know its own address.');
    need(s.approvals.legalCopy, ['approvals', 'legalCopy'], 'The lawyer has not approved the public copy.');
    need(s.approvals.privacyNotice, ['approvals', 'privacyNotice'], 'The privacy notice is not approved.');
    need(s.contact.email, ['contact', 'email'], 'People need an address for questions and deletion requests.');
    need(s.seatFee.taxText, ['seatFee', 'taxText'], 'The price does not say how GST is treated.');
    if (s.features.rakeExample) need(s.approvals.rakeExample, ['approvals', 'rakeExample'], 'The rake example is not approved.');
    if (s.features.m9) {
      need(s.approvals.m9, ['approvals', 'm9'], 'The M9 promotion is not approved.');
      // Section 3.4 of the brief: it is built once it is approved. Delete this line then.
      if (s.approvals.m9) need(false, ['features', 'm9'], 'The M9 section has not been built yet, so it can’t be switched on.');
    }
    if (s.features.whatsapp) need(s.contact.whatsapp, ['contact', 'whatsapp'], 'No WhatsApp number.');
    if (s.features.metaPixel) need(s.analytics.metaPixelId, ['analytics', 'metaPixelId'], 'No Meta Pixel ID.');

    if (s.mode === 'open') {
      need(s.legal.dmRegistration, ['legal', 'dmRegistration'], 'No District Magistrate registration number.');
      need(s.venue.address && s.venue.mapUrl && s.venue.hours, ['venue'], 'Address, map link and hours are required.');
    }
  });

export type Site = z.infer<typeof siteSchema>;
