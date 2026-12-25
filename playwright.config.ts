import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: '100%', // small pages, so one test per processor core is fine
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    // Nothing from the internet, so that a test says the same everywhere and never reaches a real service.
    // Everything outside this computer goes to an address where nobody answers.
    proxy: { server: 'http://127.0.0.1:9', bypass: 'localhost, *.localhost, 127.0.0.1' },
  },
  webServer: {
    command: 'node tests/support/serve.ts',
    wait: { stdout: /Every version is ready/ },
    timeout: 120_000,
  },
});
