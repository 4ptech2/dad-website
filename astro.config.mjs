import cloudflare from '@astrojs/cloudflare';
import { defineConfig } from 'astro/config';

export default defineConfig({
  // Pages are finished files made at build time. Only routes that opt out run on request.
  output: 'static',
  // Gives /faq rather than /faq/, matching the paths in section 5 of the brief.
  build: { format: 'file' },
  trailingSlash: 'never',
  // Nothing here uses sessions. Left on, the adapter would create storage for them on Cloudflare.
  session: false,
  adapter: cloudflare({
    // Pictures are resized during the build, so no paid image service is needed.
    imageService: 'compile',
    // No debugger port. The tests run several builds at once, and they would fight over it.
    inspectorPort: false,
  }),
});
