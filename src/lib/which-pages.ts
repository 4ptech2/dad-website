import type { Site } from './site-schema.ts';

export type Mode = Site['mode'];

/**
 * Who a build is for. "public" follows the mode. The other two are for the club's own eyes and always
 * show the whole site: "preview" for the address behind the sign-in, "offline" for the copy on a PC.
 */
export const builds = ['public', 'preview', 'offline'] as const;
export type Build = (typeof builds)[number];

/** What the pages say: they talk about the waitlist until the club is open. */
export type Stage = 'waitlist' | 'open';

/** "listed" lets search engines show the page. */
export type Page = { path: string; view: string; listed?: true };

/** Whether a build has the whole site, or only a holding screen and what has to stay up beside it. */
export const hasWholeSite = (mode: Mode, build: Build) => build !== 'public' || mode === 'waitlist' || mode === 'open';

const holding: Page = { path: '/', view: 'holding' };
const privacy: Page = { path: '/privacy', view: 'privacy' };
const wholeSite: Page[] = [
  { path: '/', view: 'home', listed: true },
  { path: '/faq', view: 'faq', listed: true },
  { path: '/legal', view: 'legal', listed: true },
  { ...privacy, listed: true },
  { path: '/responsible-play', view: 'responsible-play', listed: true },
  { path: '/terms', view: 'terms', listed: true },
  { path: '/welcome', view: 'welcome' },
];

/**
 * The pages to build, from the table in section 5 of the brief. Pages left out here are never built,
 * so a draft can't be reached by guessing its address.
 */
export function pagesFor(mode: Mode, build: Build): Page[] {
  if (hasWholeSite(mode, build)) return wholeSite;
  return mode === 'paused' ? [holding, privacy] : [holding];
}

/** What search engines may show: nothing of a draft, and nothing while the site is locked or paused. */
export const listedPaths = (mode: Mode, build: Build): string[] =>
  build === 'public' ? pagesFor(mode, build).flatMap(({ path, listed }) => (listed ? [path] : [])) : [];

/** What is answered live, by a file in src/routes. Everything else on the site is a finished file. */
export function routesFor(mode: Mode, build: Build): { path: string; file: string }[] {
  if (build === 'offline') return [];
  return [
    { path: '/api/waitlist', file: hasWholeSite(mode, build) ? 'waitlist.astro' : 'closed.astro' },
    // In every mode, so that the club can still look people up and delete them while the site is paused.
    { path: '/admin', file: 'admin.astro' },
    { path: '/api/admin/[action]', file: 'admin-action.ts' },
  ];
}

export const stageOf = (mode: Mode): Stage => (mode === 'open' ? 'open' : 'waitlist');
