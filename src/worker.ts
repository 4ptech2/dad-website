// What Cloudflare runs: the live parts of the site, and the jobs that run on a timer.
import { handle } from '@astrojs/cloudflare/handler';
import { securityHeaders } from './lib/headers.ts';
import { site } from './lib/site.ts';
import { cleanUp, tellOwner } from './server/jobs.ts';
import type { Settings } from './server/settings.ts';

const headers = Object.entries(securityHeaders(site, SITE_BUILD));

export default {
  async fetch(...request: Parameters<typeof handle>) {
    const answer = await handle(...request);
    const mine = new Response(answer.body, answer); // Some answers can't be changed, but a copy can.
    for (const [name, value] of headers) mine.headers.set(name, value);
    return mine;
  },
  /** The times are in cloudflare.config.ts. */
  async scheduled({ cron }: { cron: string }, env: Settings) {
    try {
      if (cron === '0 * * * *') await tellOwner(env, site);
      else await cleanUp(env, site);
    } catch (error) {
      console.error(error instanceof Error ? error.message : 'A job failed, without a reason.');
      throw error; // so that Cloudflare counts the run as failed
    }
  },
};
