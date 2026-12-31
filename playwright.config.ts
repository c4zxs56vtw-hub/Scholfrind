import { defineConfig } from '@playwright/test';

const baseURL = process.env.E2E_BASE_URL || 'http://localhost:3000';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60_000,
  expect: {
    timeout: 12_000,
  },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: 'playwright-report' }],
  ],
  use: {
    baseURL,
    channel: 'chromium',
    headless: true,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'off',
    ignoreHTTPSErrors: false,
  },
  projects: [
    {
      name: 'mock',
      outputDir: 'test-results/mock',
      grep: /@mock/,
      testMatch: /.*\.spec\.ts/,
      testIgnore: /responsive\.spec\.ts/,
    },
    {
      name: 'responsive',
      outputDir: 'test-results/responsive',
      testMatch: /responsive\.spec\.ts/,
    },
    {
      name: 'real',
      outputDir: 'test-results/real',
      grep: /@real/,
      testMatch: /.*\.spec\.ts/,
      testIgnore: /responsive\.spec\.ts/,
    },
  ],
});
