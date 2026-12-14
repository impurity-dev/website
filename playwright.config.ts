import { defineConfig, devices } from '@playwright/test';

/** Browser tests (docs/features/e2e.md): run against `pnpm build --mode test`, never `pnpm dev`. */
export default defineConfig({
	testDir: 'e2e',
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 1 : 0,
	reporter: process.env.CI ? [['github'], ['list']] : 'list',
	use: {
		baseURL: 'http://localhost:4173',
		trace: 'retain-on-failure',
		launchOptions: { args: ['--mute-audio'] }
	},
	webServer: {
		command: 'pnpm build --mode test && pnpm preview --port 4173',
		url: 'http://localhost:4173',
		reuseExistingServer: !process.env.CI,
		timeout: 300_000
	},
	projects: [
		{
			name: 'fast',
			testDir: 'e2e/jump',
			timeout: 60_000,
			use: { ...devices['Desktop Chrome'], viewport: { width: 1600, height: 900 } }
		},
		{
			name: 'full',
			testDir: 'e2e/full',
			timeout: 20 * 60_000,
			use: { ...devices['Desktop Chrome'], viewport: { width: 1600, height: 900 } }
		}
	]
});
