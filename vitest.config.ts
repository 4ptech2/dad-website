import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      // Several of these run a whole program or build. GitHub's computers take longer over that than most.
      { test: { name: 'unit', dir: 'tests/unit', testTimeout: 15_000 } },
      // These run the finished site in Cloudflare's own runtime, so it is built once before they start.
      { test: { name: 'worker', dir: 'tests/worker', globalSetup: 'tests/support/build-for-worker.ts', testTimeout: 15_000 } },
    ],
  },
});
