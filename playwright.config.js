import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './tests',

  testMatch: '**/*.spec.js',

  fullyParallel: false,

  workers: 1,

  timeout: 30000,

  expect: {
    timeout: 10000,
  },

  forbidOnly: !!process.env.CI,

  retries: process.env.CI ? 1 : 0,

  reporter: [
    ['list'],
    ['html', {
      outputFolder: 'playwright-report',
      open: 'never',
    }],
    ['json', {
      outputFile: 'test-results/results.json',
    }],
  ],

  use: {
    baseURL: 'http://127.0.0.1:5174',

    screenshot: 'only-on-failure',

    video: 'retain-on-failure',

    trace: 'retain-on-failure',

    actionTimeout: 10000,

    navigationTimeout: 20000,
  },

  projects: [
    {
      name: 'Chromium',
      use: {
        ...devices['Desktop Chrome'],
      },
    },
  ],

  webServer: {
    command: 'pnpm run dev --host 127.0.0.1 --port 5174 --strictPort',

    url: 'http://127.0.0.1:5174',

    reuseExistingServer: false,

    timeout: 120000,

    env: {
      VITE_SUPABASE_URL: 'https://everrest-test.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'test-placeholder',
    },
  },
})