import { readFileSync } from 'node:fs';
import { settings } from './settings.ts';

/** One fits on a line, so its link is as small as it gets. The other is long enough to break a weak layout. */
export const shortEmail = 'hello@example.com';
export const longEmail = 'membership.enquiries@a-rather-long-made-up-domain.example.com';

/** The versions of the site that the browser tests visit, each on its own port. */
export const versions = {
  // The real site.yaml, whatever it says today.
  current: { port: 4321, siteYaml: readFileSync(new URL('../../src/content/site.yaml', import.meta.url), 'utf8') },
  'locked-email': { port: 4322, siteYaml: settings({ 'contact.email': shortEmail }) },
  paused: { port: 4323, siteYaml: settings({ mode: 'paused' }) },
  'paused-email': { port: 4324, siteYaml: settings({ mode: 'paused', 'contact.email': longEmail }) },
};

export type Version = keyof typeof versions;
export const everyVersion = Object.keys(versions) as Version[];
export const address = (version: Version, path = '/') => `http://localhost:${versions[version].port}${path}`;
