import type { Site } from './site-schema.ts';
import { type Build, hasWholeSite } from './which-pages.ts';

// Both are off in drafts, and wherever there is only a holding screen.
const isCounted = (site: Site, build: Build) => build === 'public' && hasWholeSite(site.mode, build);

/** The club's number at Meta, or null when nothing from Meta may load. People are asked first: see cookie-choice.ts. */
export const pixelId = (site: Site, build: Build): string | null =>
  isCounted(site, build) && site.features.metaPixel ? site.analytics.metaPixelId : null;

/** What turns on Cloudflare's visitor counts, or null. They set no cookies and can't recognise anyone, so nobody is asked. */
export const countsToken = (site: Site, build: Build): string | null => (isCounted(site, build) ? site.analytics.cloudflareToken : null);
