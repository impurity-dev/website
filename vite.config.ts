import tailwindcss from '@tailwindcss/vite';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';
import { sveltekit } from '@sveltejs/kit/vite';
import devtoolsJson from 'vite-plugin-devtools-json';

export default defineConfig(({ mode }) => ({
	// the admin map (`core/admin.ts`): only where `ADMIN=true` is set
	define: { __ADMIN__: JSON.stringify(loadEnv(mode, process.cwd(), '').ADMIN === 'true') },
	plugins: [tailwindcss(), sveltekit(), devtoolsJson()],
	build: {
		target: 'esnext'
	},
	server: {
		port: 5173
	},
	test: {
		expect: { requireAssertions: true },
		clearMocks: true,
		unstubGlobals: true,
		unstubEnvs: true,
		projects: [
			{
				extends: './vite.config.ts',
				test: {
					name: 'client',
					include: ['src/**/*.svelte.{test,spec}.{js,ts}'],
					exclude: ['src/lib/server/**']
				}
			},
			{
				extends: './vite.config.ts',
				test: {
					name: 'server',
					environment: 'node',
					// the city's whole-map route finding is the first thing many tests ask for
					testTimeout: 20_000,
					include: ['src/**/*.{test,spec}.{js,ts}'],
					exclude: ['src/**/*.svelte.{test,spec}.{js,ts}']
				}
			}
		]
	}
}));
