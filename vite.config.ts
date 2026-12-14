import tailwindcss from '@tailwindcss/vite';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';
import { sveltekit } from '@sveltejs/kit/vite';
import devtoolsJson from 'vite-plugin-devtools-json';
import { mdsvex } from 'mdsvex';
import adapter from '@sveltejs/adapter-static';

export default defineConfig(({ mode }) => ({
	// the admin map (`core/admin.ts`): only where `ADMIN=true` is set
	define: { __ADMIN__: JSON.stringify(loadEnv(mode, process.cwd(), '').ADMIN === 'true') },
	plugins: [
		tailwindcss(),
		// SvelteKit 3 reads its config here, not from `svelte.config.js`
		sveltekit({
			// `$lib` is gone in SvelteKit 3 (`#lib`); kept, as it is used throughout
			alias: { $lib: 'src/lib' },
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			// Plain files, so any static host can serve the site. Both pages are drawn at build
			// time; the terminal version then runs entirely in the browser.
			adapter: adapter({ fallback: '404.html' }),
			// GitHub Pages serves a project site from /<repo>; the deploy workflow sets this
			paths: { base: (process.env.BASE_PATH ?? '') as '' | `/${string}` },
			preprocess: [mdsvex({ extensions: ['.svx', '.md'] })],
			extensions: ['.svelte', '.svx', '.md']
		}),
		devtoolsJson()
	],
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
