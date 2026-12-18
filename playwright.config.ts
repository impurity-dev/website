import { defineConfig, devices } from '@playwright/test';

/** Set to test a deployed site (the `smoke` project); otherwise a test build is made and served. */
const SITE = process.env.E2E_BASE_URL?.replace(/\/?$/, '/');

/** A runner has the time: a browser test may take three times as long there before it is called stuck. */
const PATIENCE = process.env.CI ? 3 : 1;

/** Browser tests (docs/features/e2e.md): run against `pnpm build --mode test`, never `pnpm dev`. */

export default defineConfig({
    testDir: 'e2e',
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 1 : 0,
    reporter: process.env.CI ? [['github'], ['list']] : 'list',
    use: {
        baseURL: SITE ?? 'http://localhost:4173',
        trace: 'retain-on-failure',
        launchOptions: { args: ['--mute-audio'] }
    },
    webServer: SITE
        ? undefined
        : {
              command: 'pnpm build --mode test && pnpm preview --port 4173',
              url: 'http://localhost:4173',
              reuseExistingServer: !process.env.CI,
              timeout: 300_000
          },
    projects: [
        {
            name: 'fast',
            testDir: 'e2e/jump',
            timeout: 60_000 * PATIENCE,
            use: { ...devices['Desktop Chrome'], viewport: { width: 1600, height: 900 } }
        },
        {
            // the phone size AGENTS.md asks every look to be checked at
            name: 'mobile',
            testDir: 'e2e/jump',
            testIgnore: /destinations/,
            timeout: 60_000 * PATIENCE,
            use: {
                ...devices['Desktop Chrome'],
                viewport: { width: 390, height: 780 },
                hasTouch: true
            }
        },
        {
            // a deployed site: `E2E_BASE_URL=https://… pnpm e2e:smoke`
            name: 'smoke',
            testDir: 'e2e/smoke',
            timeout: 60_000,
            use: { ...devices['Desktop Chrome'], viewport: { width: 1600, height: 900 } }
        },
        {
            name: 'full',
            testDir: 'e2e/full',
            timeout: 60 * 60_000,
            use: { ...devices['Desktop Chrome'], viewport: { width: 1600, height: 900 } }
        }
    ]
});
