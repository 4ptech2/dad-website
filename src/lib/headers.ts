import { countsToken, pixelId } from './analytics.ts';
import type { Site } from './site-schema.ts';
import { type Build, hasWholeSite } from './which-pages.ts';

const self = "'self'";
const nothing = "'none'";

/**
 * Section 15 of the brief. Every answer carries these: finished files get them from the _headers file that
 * site-pages.ts writes, and live answers from worker.ts.
 */
export function securityHeaders(site: Site, build: Build): Record<string, string> {
  const whole = hasWholeSite(site.mode, build);
  const botCheck = whole && build !== 'offline' ? ['https://challenges.cloudflare.com'] : [];
  const [metaScript, metaEvents] = pixelId(site, build) ? [['https://connect.facebook.net'], ['https://www.facebook.com']] : [[], []];
  const media = whole && build !== 'offline' && site.features.videos && site.media ? [self, site.media] : []; // captions, then videos
  const [countScript, counts] = countsToken(site, build) ? [['https://static.cloudflareinsights.com'], ['https://cloudflareinsights.com']] : [[], []];

  // What a page may load or send, and where. Anything not listed is refused.
  const policy = {
    'default-src': [nothing],
    'script-src': [self, ...botCheck, ...metaScript, ...countScript],
    'style-src': [self],
    'font-src': [self],
    'img-src': [self, ...metaEvents, ...(whole ? [] : ['data:'])], // for the blank icon in Base.astro
    'media-src': media,
    'connect-src': [self, ...metaEvents, ...counts],
    'frame-src': botCheck,
    'form-action': [self],
    'base-uri': [nothing],
    'frame-ancestors': [nothing],
  };

  return {
    'Content-Security-Policy': Object.entries(policy)
      .filter(([, sources]) => sources.length > 0)
      .map(([name, sources]) => [name, ...sources].join(' '))
      .join('; '),
    'Strict-Transport-Security': 'max-age=31536000',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  };
}
