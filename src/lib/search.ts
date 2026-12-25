// What search engines and shared links read: section 14 of the brief.
import { factsFrom } from './facts.ts';
import { openingHours } from './opening-hours.ts';
import type { HomeWords } from './read-words.ts';
import type { Site } from './site-schema.ts';
import { stageOf } from './which-pages.ts';
import { fillIn } from './words.ts';

/** Lets search engines in, and tells them where the list of pages is. */
export const robots = (website: string) => `User-agent: *\nAllow: /\n\nSitemap: ${website}/sitemap.xml\n`;

export const sitemap = (website: string, paths: string[]) =>
  [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...paths.map((path) => `  <url><loc>${website}${path}</loc></url>`),
    '</urlset>',
    '',
  ].join('\n');

/** Who runs the club. Where it is stays out of it until the club opens. */
export function organization({ mode, name, legalName, website, contact, venue }: Site): string {
  const open = stageOf(mode) === 'open';
  const data = {
    '@context': 'https://schema.org',
    // An Organization can't have opening hours. A LocalBusiness is one that can.
    '@type': open ? 'LocalBusiness' : 'Organization',
    name,
    legalName,
    url: `${website}/`,
    logo: `${website}/apple-touch-icon.png`,
    email: contact.email ?? undefined,
    telephone: contact.phone ?? undefined,
    ...(open && {
      address: { '@type': 'PostalAddress', streetAddress: venue.address, addressCountry: 'IN' },
      hasMap: venue.mapUrl,
      openingHoursSpecification: openingHours(venue.hours ?? '')?.map(({ days, opens, closes }) => ({
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: days,
        opens,
        closes,
      })),
    }),
  };
  // So that nothing in it can end the script it is put in.
  return JSON.stringify(data).replaceAll('<', '\\u003c');
}

export type SharingWords = { name: string[]; line: string };

/** The words on the picture beside a shared link. */
export const sharingWords = (site: Site, { search }: HomeWords): SharingWords => ({
  name: site.name.split(' ').slice(0, 2),
  line: fillIn(search.picture, factsFrom(site), { draft: false }),
});
