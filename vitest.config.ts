import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      { test: { name: 'unit', dir: 'tests/unit' } },
      // These run the finished site in Cloudflare's own runtime, so it is built once before they start.
      { test: { name: 'worker', dir: 'tests/worker', globalSetup: 'tests/support/build-for-worker.ts', testTimeout: 15_000 } },
    ],
  },
});
