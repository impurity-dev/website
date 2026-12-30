import tailwindcss from '@tailwindcss/vite';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';
import { sveltekit } from '@sveltejs/kit/vite';
import devtoolsJson from 'vite-plugin-devtools-json';
import { mdsvex } from 'mdsvex';
import adapter from '@sveltejs/adapter-static';

export default defineConfig(({ mode }) => ({
    // the admin map (`core/admin.ts`): only where `ADMIN=true` is set
    define: {
        __ADMIN__: JSON.stringify(loadEnv(mode, process.cwd(), '').ADMIN === 'true'),
        // browser tests reach the experience through the page (`core/e2e.ts`)
        __E2E__: JSON.stringify(loadEnv(mode, process.cwd(), '').E2E === 'true')
    },
    plugins: [
        tailwindcss(),
        // mdsvex 1.x is a Vite plugin (not a Svelte preprocessor), and goes before SvelteKit
        mdsvex({ extensions: ['.svx', '.md'] }),
        // SvelteKit 3 reads its config here, not from `svelte.config.js`
        sveltekit({
            compilerOptions: {
                // Force runes mode for the project, except for libraries. Can be removed in svelte 6.
                runes: ({ filename }) => (filename.split(/[/\\]/).includes('node_modules') ? undefined : true)
            },
            // Plain files, so any static host can serve the site. Both pages are drawn at build
            // time; the terminal version then runs entirely in the browser.
            adapter: adapter({ fallback: '404.html' }),
            // GitHub Pages serves a project site from /<repo>; the deploy workflow sets this
            paths: { base: (process.env.BASE_PATH ?? '') as '' | `/${string}` },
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
        // A unit test is short. A sweep or minutes of a simulated city is registered with
        // `integration()` (`#lib/_test/integration`) and only exists under `pnpm test:integration`
        // (`INTEGRATION=1`), so `pnpm test` never reports it skipped (docs/features/testing.md).
        // The integration run has minutes-long simulations: half the cores, so none is starved into its
        // timeout by the rest (a quiet city alone takes about a minute).
        ...(process.env.INTEGRATION === '1' ? { maxWorkers: '50%' } : {}),
        coverage: {
            provider: 'v8',
            // the game's code, not what tests, stories and exhibits are made of
            include: ['src/lib/**/*.{ts,svelte}'],
            exclude: [
                'src/lib/**/*.{test,stories,exhibits}.*',
                'src/lib/**/*.stories.svelte',
                'src/lib/**/*.exhibits.*',
                'src/lib/_test/**',
                'src/lib/_storybook/**',
                'src/lib/**/*.d.ts'
            ],
            // reports/ is not committed (.gitignore): `pnpm report` gathers every analysis there
            reportsDirectory: 'reports/coverage',
            reporter: ['text-summary', 'html', 'json-summary', 'lcov'],
            reportOnFailure: true,
            // the build fails under these (owner, 2026-12-18). Set a point or two under what the unit
            // tests reach: 90 on every metric for every folder and the whole (owner, 2026-12-19); raise them as coverage
            // grows, never lower them. The pure layers are held higher than the screens and 3D.
            thresholds: {
                lines: 96,
                statements: 95,
                functions: 94,
                branches: 90,
                'src/lib/core/**': { lines: 97, statements: 96, functions: 95, branches: 90 },
                'src/lib/content/**': { lines: 99, statements: 99, functions: 99, branches: 90 },
                'src/lib/engine/**': { lines: 97, statements: 96, functions: 95, branches: 93 },
                'src/lib/environment/**': { lines: 95, statements: 95, functions: 95, branches: 90 },
                'src/lib/kit/**': { lines: 96, statements: 95, functions: 96, branches: 90 },
                'src/lib/sims/**': { lines: 96, statements: 95, functions: 91, branches: 90 },
                'src/lib/visit/**': { lines: 95, statements: 95, functions: 94, branches: 90 },
                'src/lib/app/**': { lines: 95, statements: 94, functions: 93, branches: 90 },
                'src/lib/resume/**': { lines: 97, statements: 96, functions: 94, branches: 90 }
            }
        },
        clearMocks: true,
        unstubGlobals: true,
        unstubEnvs: true,
        projects: [
            {
                extends: './vite.config.ts',
                // Svelte's browser build, so a component can be mounted in happy-dom
                resolve: { conditions: ['browser'] },
                test: {
                    name: 'client',
                    environment: 'happy-dom',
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
                    // Stryker's runners run instrumented code, several at once: slower, never wrong
                    testTimeout: process.env.STRYKER_MUTATOR_WORKER ? 60_000 : 10_000,
                    // the first test of a file may be the one that loads the world's code
                    hookTimeout: 30_000,
                    include: ['src/**/*.{test,spec}.{js,ts}', 'scripts/**/*.test.ts'],
                    exclude: [
                        'src/**/*.svelte.{test,spec}.{js,ts}',
                        // files that are only sweeps: not loaded by `pnpm test`
                        ...(process.env.INTEGRATION === '1' ? [] : ['src/**/*.integration.test.ts'])
                    ]
                }
            }
        ]
    }
}));
