import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:4321';
const browserSpecs = ['tests/e2e/*.spec.ts', 'tests/accessibility.spec.ts', 'tests/workspace.spec.ts'];

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  use: {
    baseURL,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
      testMatch: browserSpecs,
      testIgnore: ['**/production-gate.spec.ts', '**/ui-polish.spec.ts', '**/seo-sharing.spec.ts', '**/paid-mode.spec.ts'],
    },
    {
      name: 'mobile-chrome',
      use: { ...devices['Pixel 5'] },
      testMatch: browserSpecs,
      testIgnore: ['**/production-gate.spec.ts', '**/ui-polish.spec.ts', '**/seo-sharing.spec.ts', '**/paid-mode.spec.ts'],
    },
    {
      name: 'production-gate',
      use: { 
        ...devices['Desktop Chrome'],
      },
      testMatch: 'tests/e2e/production-gate.spec.ts',
    },
    {
      name: 'paid-mode',
      use: { 
        ...devices['Desktop Chrome'],
      },
      testMatch: 'tests/e2e/paid-mode.spec.ts',
    },
    {
      name: 'paid-mode-mobile',
      use: { 
        ...devices['Pixel 5'],
      },
      testMatch: 'tests/e2e/paid-mode.spec.ts',
    },
    {
      name: 'ui-polish',
      use: { 
        ...devices['Desktop Chrome'],
      },
      testMatch: 'tests/e2e/ui-polish.spec.ts',
    },
    {
      name: 'seo-sharing',
      use: { 
        ...devices['Desktop Chrome'],
      },
      testMatch: 'tests/e2e/seo-sharing.spec.ts',
    },
  ],
  webServer: process.env.PLAYWRIGHT_BASE_URL ? undefined : {
    command: 'npm run preview -- --port 4321',
    url: 'http://localhost:4321',
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
  },
});
