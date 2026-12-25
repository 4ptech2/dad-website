import { buildSite } from './build.ts';
import { readyForWaitlist, settings } from './settings.ts';
import { madeUp } from './worker.ts';

/** The versions of the site the Worker tests run, built once for all of them. */
export default async function build() {
  const versions = {
    'worker-waitlist': settings({ ...readyForWaitlist, website: 'https://club.test', 'game.others': ['Chess', 'Bridge'] }),
    'worker-paused': settings({ mode: 'paused', website: 'https://club.test' }),
  };
  await Promise.all(
    Object.entries(versions).map(async ([name, siteYaml]) => {
      const { ok, log } = await buildSite(name, siteYaml, 'public', {}, madeUp);
      if (!ok) throw new Error(log);
    }),
  );
}
