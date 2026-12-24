// What Cloudflare runs: the live parts of the site, and the jobs that run on a timer.
import { handle } from '@astrojs/cloudflare/handler';
import { site } from './lib/site.ts';
import { cleanUp, tellOwner } from './server/jobs.ts';
import type { Settings } from './server/settings.ts';

export default {
  fetch: handle,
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
