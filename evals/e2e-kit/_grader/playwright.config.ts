import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  retries: 0,
  workers: 1,
  reporter: [['list']],
  outputDir: process.env.E2E_OUT ?? 'test-results',
  use: { headless: true },
});
