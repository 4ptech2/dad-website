import { bindings, defineConfig, triggers } from 'cf/config';

/** A setting from GitHub, or undefined when it is empty or missing. docs/SETUP.md says where each comes from. */
const given = (name: string) => process.env[name] || undefined;
/** Kept out of logs and the dashboard. Listed only when it is there, because publishing fails without its value. */
const secret = (name: string) => (given(name) ? bindings.secret() : undefined);

const ownerEmail = given('OWNER_NOTIFY_EMAIL');

export default defineConfig(({ isPreview }) => ({
  worker: {
    name: 'meridian-nine',
    compatibilityDate: '2026-12-17',
    entrypoint: './src/worker.ts',
    assets: {
      notFoundHandling: '404-page',
      // These are answered live. Browsers would otherwise get the "page not found" file for them.
      runWorkerFirst: ['/api/*', '/admin', '/admin/*'],
    },
    env: {
      // The applicant list. "none" is for a locked or paused site that has no database yet.
      // Previews have a database of their own, with made-up people.
      DB:
        given('DATABASE_ID') === 'none'
          ? undefined
          : bindings.d1({ name: isPreview ? 'meridian-nine-preview' : 'meridian-nine', id: given('DATABASE_ID') }),
      TURNSTILE_SECRET_KEY: secret('TURNSTILE_SECRET_KEY'),
      ACCESS_TEAM_DOMAIN: secret('ACCESS_TEAM_DOMAIN'),
      ACCESS_AUD: secret('ACCESS_AUD'),
      OWNER_NOTIFY_EMAIL: secret('OWNER_NOTIFY_EMAIL'),
      // Can write to the owner and to nobody else.
      OWNER_MAIL: ownerEmail ? bindings.sendEmail({ allowedDestinationAddresses: [ownerEmail] }) : undefined,
    },
    // The jobs in src/server/jobs.ts. Previews don't need them.
    triggers: isPreview
      ? []
      : [
          triggers.scheduled({ schedule: '0 * * * *' }), // every hour: tell the owner
          triggers.scheduled({ schedule: '30 21 * * *' }), // 3 in the morning in India: delete what is old enough
        ],
    // Without this line Cloudflare would put the site on a public workers.dev address,
    // which would also be a way round the admin sign-in (section 9 of the brief).
    workersDev: false,
    // Pull requests do get workers.dev addresses. Cloudflare Access keeps them private:
    // see docs/SETUP.md, and scripts/check-private.mjs, which tests it every time.
    previewUrls: true,
    // Only what the site writes itself: an entry's ID and what happened to it. Cloudflare's own record
    // of each request would hold visitors' addresses, so that stays off.
    observability: { logs: { enabled: true, invocationLogs: false } },
  },
}));
