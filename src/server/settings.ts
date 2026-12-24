import type { D1Database, SendEmail } from '@cloudflare/workers-types';

/** What Cloudflare gives the server. cloudflare.config.ts lists the same names, and docs/SETUP.md says where they come from. */
export type Settings = {
  /** Missing only while the site is locked or paused and no database has been made yet. */
  DB?: D1Database;
  TURNSTILE_SECRET_KEY?: string;
  ACCESS_TEAM_DOMAIN?: string;
  ACCESS_AUD?: string;
  OWNER_NOTIFY_EMAIL?: string;
  OWNER_MAIL?: SendEmail;
};
