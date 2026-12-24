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

export type Page = { path: string; view: string };

const holding: Page = { path: '/', view: 'holding' };
const privacy: Page = { path: '/privacy', view: 'privacy' };
const wholeSite: Page[] = [
  { path: '/', view: 'home' },
  { path: '/faq', view: 'faq' },
  { path: '/legal', view: 'legal' },
  { path: '/responsible-play', view: 'responsible-play' },
  privacy,
  { path: '/terms', view: 'terms' },
];

/**
 * The pages to build, from the table in section 5 of the brief. Pages left out here are never built,
 * so a draft can't be reached by guessing its address.
 */
export function pagesFor(mode: Mode, build: Build): Page[] {
  if (build !== 'public') return wholeSite;
  if (mode === 'locked') return [holding];
  if (mode === 'paused') return [holding, privacy];
  return wholeSite;
}

export const stageOf = (mode: Mode): Stage => (mode === 'open' ? 'open' : 'waitlist');
