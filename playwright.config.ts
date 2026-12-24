import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: '100%', // small pages, so one test per processor core is fine
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  webServer: {
    command: 'node tests/support/serve.ts',
    wait: { stdout: /Every version is ready/ },
    timeout: 120_000,
  },
});
