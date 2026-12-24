import { defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'meridian-nine',
    compatibilityDate: '2026-12-17',
    assets: { notFoundHandling: '404-page' },
    // Without this line Cloudflare would put the site on a public workers.dev address,
    // which would also be a way round the admin sign-in (section 9 of the brief).
    workersDev: false,
    // Pull requests do get workers.dev addresses. Cloudflare Access keeps them private:
    // see docs/SETUP.md, and scripts/check-private.mjs, which tests it every time.
    previewUrls: true,
    // Request logs hold visitors' IP addresses, so none are kept.
    observability: { enabled: false },
  },
});
