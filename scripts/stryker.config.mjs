/**
 * Mutation testing (StrykerJS): each rule of the game is changed in small ways (a flipped test, a
 * removed branch, a different number) and the unit tests must go red. The score is in
 * `reports/mutation/`. Slow, so it runs in CI (`.github/workflows/mutations.yml`), never by hand;
 * `pnpm test:mutations -- --mutate src/lib/core/data/tally.ts` tries one file.
 */
export default {
    // named, since pnpm keeps the runner out of the places Stryker looks for plugins
    plugins: ['@stryker-mutator/vitest-runner'],
    testRunner: 'vitest',
    vitest: { configFile: 'vite.config.ts' },
    // the game's rules: pure and seeded, so a changed line has a test that should notice
    mutate: ['src/lib/{core,content,environment,sims,kit}/**/*.ts', '!src/lib/**/*.{test,stories,exhibits}.ts', '!src/lib/**/{ui,world}.ts', '!src/lib/**/*.worker.ts'],
    // Stryker's own copy of the project would need the TypeScript API, which 7.1 does not have
    inPlace: true,
    // instrumented code is slower, and the city's tests have a 10 s limit: fewer runners at once
    concurrency: 4,
    // the first run of every test, instrumented, takes minutes: Stryker's default wait is 5
    dryRunTimeoutMinutes: 30,
    coverageAnalysis: 'perTest',
    // a mutant that makes a loop endless is a caught mutant after this long
    timeoutMS: 20_000,
    timeoutFactor: 2,
    // what a run learned is kept, so the next one only redoes the code and tests that changed
    incremental: true,
    incrementalFile: 'reports/stryker-incremental.json',
    reporters: ['clear-text', 'progress', 'html', 'json'],
    htmlReporter: { fileName: 'reports/mutation/index.html' },
    jsonReporter: { fileName: 'reports/mutation/mutation.json' },
    // no `break` yet: set it a little under the first score the CI run reports, then raise it
    thresholds: { high: 80, low: 60, break: null },
    tempDirName: '.stryker-tmp',
    cleanTempDir: true
};
