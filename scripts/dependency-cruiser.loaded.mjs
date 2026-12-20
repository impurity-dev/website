/**
 * What the page loads at once (a dynamic `import()` is fetched later, so it is left out): the
 * plain résumé loads no Babylon and none of the game, and a unit's index.ts and ui.ts bring in
 * no Babylon (that is `world.ts`'s). Run with the layout rules by `pnpm depcruise`.
 */
const LIB = 'src/lib';
const BABYLON = 'node_modules/@babylonjs/';

/** @type {import('dependency-cruiser').IConfiguration} */
export default {
    forbidden: [
        {
            name: 'rules-without-3d',
            comment: 'a unit’s index.ts and ui.ts bring in no Babylon',
            severity: 'error',
            from: { path: [`^${LIB}/(kit|sims|visit)/[^/]+/(index|ui)\\.ts$`, `^${LIB}/environment/index\\.ts$`] },
            to: { path: BABYLON, reachable: true }
        },
        {
            name: 'resume-without-game',
            comment: 'the plain résumé loads no Babylon and none of the game (enter.ts fetches it on request)',
            severity: 'error',
            from: { path: '^src/routes/resume/\\+page\\.svelte$' },
            to: {
                path: [BABYLON, `^${LIB}/visit/`, `^${LIB}/kit/(watcher|stealth|rewards|audio|explore|identity)/`, `^${LIB}/app/(?!game/enter\\.ts$)`],
                reachable: true
            }
        }
    ],
    options: {
        doNotFollow: { path: 'node_modules' },
        includeOnly: { path: ['^src', BABYLON] },
        exclude: { path: ['\\.d\\.ts$', '\\.test\\.ts$', '^src/lib/_test/', '^src/lib/_storybook/'], dynamic: true },
        tsPreCompilationDeps: false,
        tsConfig: { fileName: 'tsconfig.json' }
    }
};
