/** Who this build is for. src/lib/site-pages.ts sets it. */
declare const SITE_BUILD: import('./lib/which-pages.ts').Build;

/** The bot check's public key, or nothing when there is no bot check. src/lib/site-pages.ts sets it. */
declare const TURNSTILE_SITE_KEY: string;

declare module 'cloudflare:workers' {
  export const env: import('./server/settings.ts').Settings;
}

declare namespace App {
  interface Locals {
    /** The email address the person looking at the admin list signed in with. src/middleware.ts sets it. */
    admin: string;
  }
}
