import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { type Build, type Mode, pagesFor } from '../../src/lib/which-pages.ts';
import { readyForOpen, readyForWaitlist, settings, withPixel } from './settings.ts';
import { mediaAddress, type MadeUpVideo } from './videos.ts';
import { madeUp } from './worker.ts';

/** One fits on a line, so its link is as small as it gets. The other is long enough to break a weak layout. */
export const shortEmail = 'hello@example.com';
export const longEmail = 'membership.enquiries@a-rather-long-made-up-domain.example.com';

const real = readFileSync(new URL('../../src/content/site.yaml', import.meta.url), 'utf8');

/** The versions of the site that the browser tests visit, each on its own port. */
export const versions = {
  // The real site.yaml, whatever it says today: first as the public gets it, then as a draft.
  current: { port: 4321, siteYaml: real, kind: 'public' },
  draft: { port: 4322, siteYaml: real, kind: 'preview' },
  'locked-email': { port: 4323, siteYaml: settings({ 'contact.email': shortEmail }), kind: 'public' },
  paused: { port: 4324, siteYaml: settings({ mode: 'paused' }), kind: 'public' },
  'paused-email': { port: 4325, siteYaml: settings({ mode: 'paused', 'contact.email': longEmail }), kind: 'public' },
  waitlist: { port: 4326, siteYaml: settings(readyForWaitlist), kind: 'public', env: madeUp },
  open: {
    port: 4327,
    siteYaml: settings({
      ...readyForOpen,
      'contact.email': longEmail,
      // As long as real ones may be.
      'venue.address': 'Third Floor, Made-up Tower, 1 Made-up Street, Sector 65, Gurugram, Haryana',
      'venue.hours': 'Monday to Thursday, 3 am to 4:30 am; Friday, Saturday and Sunday, 3 am to 5 am',
      media: mediaAddress,
    }),
    kind: 'public',
    videos: [{}, { title: 'Another made-up video, with a name that needs two lines' }],
  },
  // With Meta's pixel on, so every page asks about cookies.
  pixel: { port: 4328, siteYaml: settings(withPixel), kind: 'public', env: madeUp },
} satisfies Record<string, { port: number; siteYaml: string; kind: Build; env?: Record<string, string>; videos?: MadeUpVideo[] }>;

export type Version = keyof typeof versions;
export const everyVersion = Object.keys(versions) as Version[];
export const address = (version: Version, path = '/') => `http://localhost:${versions[version].port}${path}`;

/** Every page that version should have, and one it shouldn't. */
export function pagesOf(version: Version): string[] {
  const { siteYaml, kind } = versions[version];
  const { mode } = parse(siteYaml) as { mode: Mode };
  return [...pagesFor(mode, kind).map(({ path }) => path), '/no-such-page'];
}
