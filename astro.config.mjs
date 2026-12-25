import cloudflare from '@astrojs/cloudflare';
import { defineConfig } from 'astro/config';
import { sitePages } from './src/lib/site-pages.ts';

export default defineConfig({
  // Pages are finished files made at build time. Only routes that opt out run on request.
  output: 'static',
  // Gives /faq rather than /faq/, matching the paths in section 5 of the brief.
  // Styles stay in files of their own, so the security policy can refuse any that are written into a page.
  build: { format: 'file', inlineStylesheets: 'never' },
  trailingSlash: 'never',
  integrations: [sitePages()],
  vite: {
    build: {
      // The oldest phone browsers worth supporting, and what the offline copy has to run in.
      target: ['chrome109', 'firefox115', 'safari15.4'],
      cssTarget: ['chrome109', 'firefox115', 'safari15.4'],
      assetsInlineLimit: 0,
    },
  },
  // Nothing here uses sessions. Left on, the adapter would create storage for them on Cloudflare.
  session: false,
  adapter: cloudflare({
    // Pictures are resized during the build, so no paid image service is needed.
    imageService: 'compile',
    // Finished pages are made in Node, where the Markdown engine and the file system are.
    prerenderEnvironment: 'node',
    // No debugger port. The tests run several builds at once, and they would fight over it.
    inspectorPort: false,
  }),
});
