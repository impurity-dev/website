# Testing: a hierarchy of tests

[Documents](../README.md) · Browser tests: [e2e](e2e.md)

Cheapest first. **The unit tier is run constantly, so it stays fast**; the rest run before a push and in CI
(owner, 2026-12-14, 2026-12-30). **Test at the cheapest tier that can prove it:** a quick check of one rule is a unit
test; one that is involved and slow (a whole play-through, a sweep) is an integration test; one that needs many
components running together is a browser (e2e) test. Pre-commit runs the unit tier only; pre-push and CI run all of them.

```mermaid
flowchart LR
  unit["1 unit<br/>seconds, every change"] --> verify["2 verification<br/>integration + browser jumps"] --> ci["3 CI only<br/>mutation testing, full playthrough"]
```

| Tier           | Command                 | Holds                                                                    | Run                                       |
| -------------- | ----------------------- | ------------------------------------------------------------------------ | ----------------------------------------- |
| 1 Unit         | `pnpm test:unit`        | Watch, only the tests the edit touches                                   | While editing                             |
| 1 Unit         | `pnpm test:changed`     | Unit tests of files changed since the last commit                        | Before a commit                           |
| 1 Unit         | `pnpm test`             | Every unit test                                                          | CI `unit` (`test:coverage`)               |
| 2 Verification | `pnpm test:integration` | Tests made with `integration()`: sweeps, long sims, a whole play-through | Pre-push, `pnpm verify`, CI `integration` |
| 2 Verification | `pnpm e2e`              | Browser jump specs ([e2e](e2e.md))                                       | Pre-push, `pnpm verify`, CI `e2e`         |
| 2 Verification | `pnpm verify`           | format, lint, check, plans, 1 and 2 above                                | Work finished, once                       |
| 3 CI only      | `pnpm test:mutations`   | StrykerJS: mutants of the rules must fail a test                         | `mutations.yml`, never locally            |
| 3 CI only      | `pnpm e2e:full`         | The whole visit from the chooser, ~15 min                                | `e2e-full.yml`, nightly and by hand       |

## Rules

- **A unit test finishes in under a second** (10 s is its limit). Anything that sweeps every seed,
  every landmark, builds a district or runs minutes of a simulated city is tier 2: register it
  with `integration('…', () => {})` (`#lib/_test/integration`), beside its code. It exists only under
  `pnpm test:integration` (`INTEGRATION=1`), so `pnpm test` never reports it skipped. A suite of
  only such tests uses `describeIntegration`; a file of only sweeps is named `*.integration.test.ts`.
- `integration()` sets the 120 s limit: never add a timeout of your own, and never lengthen a
  unit test's to make it pass. Make it an `integration`, or make it smaller.
- A new slow test is found by running `pnpm vitest --run --reporter=json --outputFile=/tmp/t.json`
  and sorting by duration; a test over 1 s becomes an `integration`.
- Stryker (`scripts/stryker.config.mjs`) mutates `src/lib/{core,content,sims,kit}` and runs the unit tier only (integration tests are not loaded without `INTEGRATION=1`), so a mutant must be caught by a unit test. The score is in `reports/mutation/`.
- Tests cost their first load: the first untagged test of a file may pay for building the world's
  code (about 3 s in `street-set.test.ts`). Do not move it to `integration` for that.

## Where tests and fixtures live

- A test sits beside its code (`<unit>.test.ts`), a story beside what it shows, a fixture as
  `<Unit>.exhibits.ts` or `Structures.exhibits.ts`.
- `src/lib/_test/` is the one folder outside the layers: shared mocks (`lite-mock.ts`) for tests only.

## Properties

A rule that holds "for any input" is a property (`fast-check`), not a hand-rolled seed sweep. Use one
for a pure rule with a short statement; a whole system over time stays a seeded simulation.

- `property(name, [arbitraries], predicate)` from `#lib/_test/property`: 100 cases, no config of its
  own, the predicate uses `expect`. `propertyIntegration` is 2000 cases, registered like
  `integration()`; a property over about 2 s is one. Generators of a game type sit beside its test.
- **Seed:** `PROPERTY_SEED`, fixed locally (a green test stays green), set to the run id in CI
  (`build.yml` prints it). A failure prints the seed and the shrunk case; replay with
  `PROPERTY_SEED=<seed> pnpm vitest --run <file>`. A bug a property finds gets a plain example test
  of the shrunk case beside it.
- Held today (`*.property.test.ts`): the shell (any line runs, nothing prints `undefined`, `cd` into the
  owner's home is `Permission denied` until the opening is over), `StateMachine` (any moves end in a declared
  state, a refused move changes nothing, run to completion), `parsePath`/`pathOf`, `rng`, `withDefaults`,
  the walking map (`blocked`; routes clear of everything: integration), the stages (any order of asking
  keeps one part running, and `skip tutorial` plus the ways out reach free play).

## Every check

| Check                                                         | Guards                                                                                                                                                                                                                               | Command                        | Runs                           |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------ | ------------------------------ |
| `knip` (`knip.jsonc`)                                         | dead files, unused dependencies, and an export no other file imports (a unit's `index.ts` door may offer more); ignores carry a reason                                                                                               | `pnpm lint`, pre-commit        | CI `check`                     |
| `depcruise` (`scripts/dependency-cruiser.mjs`, `.loaded.mjs`) | the layout: layers, chapters and their `CROSSINGS`, doors (`index.ts`, `ui.ts`, `world.ts`), no Babylon in a door, the plain résumé loads no game                                                                                    | `pnpm depcruise`, pre-commit   | CI `check`                     |
| coverage (`vite.config.ts`)                                   | unit-test coverage floors, overall and for `core`, `content`, `engine`                                                                                                                                                               | `pnpm test:coverage`, pre-push | CI `unit`                      |
| `jscpd` (`.jscpd.json`)                                       | copy-paste in `src`, under 1 % (tests, stories and exhibits are left out)                                                                                                                                                            | `pnpm dup`, pre-commit         | CI `check`                     |
| ESLint (`eslint.config.js`)                                   | how the code is written, one configuration for all files: `new` of a part, `window`, storage, constructors, class names, a source file under 500 lines, a few SonarJS rules, no focused or disabled test; every disable has a reason | `pnpm lint`                    | CI `check`                     |
| `content/source.test.ts`                                      | content has no empty text, ordered periods, no contact detail in source, employers, titles and years as `resume.pdf` says (`resume.pdf.txt`, from the résumé extract script)                                                         | `pnpm test`                    | Unit                           |
| `check-build.mjs` caps                                        | whole build gzipped JS and its largest file (set 2026-12-17, ~10% over); `/resume` 200 KB                                                                                                                                            | `pnpm check:build`             | CI `build`                     |
| `visual.spec.ts`                                              | `/resume`, chooser, terminal log at both sizes (baselines in `e2e/jump/visual.spec.ts-snapshots`)                                                                                                                                    | `pnpm e2e`                     | CI `e2e`                       |
| `motion.spec.ts`                                              | reduced motion: still chooser, instant leave, skip, door, prompt                                                                                                                                                                     | `pnpm e2e`                     | CI `e2e`                       |
| `check-links.mjs`                                             | external links answer; a warning, never red                                                                                                                                                                                          | `pnpm check:links`             | CI `build`                     |
| `scripts/agent-check.mjs`                                     | each edit of a `src` or `e2e` `.ts`/`.svelte` file is linted at once (exit 2 sends the finding to the agent); an agent cannot stop while `pnpm check` or `pnpm test:changed` fails (once, then it must say what is not done)         | `.claude/settings.json` hooks  | Claude Code, tested on 2.1.332 |
| `pnpm audit --prod`                                           | known holes in what ships (high or critical fail)                                                                                                                                                                                    | CI step                        | `check`, weekly                |

## Guards (scripts)

- **OOP lint ratchet (baseline now empty):** ESLint 10 bulk suppressions. `eslint . --suppress-rule <id>` writes `eslint-suppressions.json` (prettier-ignored); a fixed break makes `eslint` fail until `eslint . --prune-suppressions`; `--pass-on-unpruned-suppressions` ignores that. `scripts/check-suppressions.mjs` (`pnpm suppressions:check`, pre-commit) fails if a count rose against `HEAD`. Rules: `scripts/eslint-oop.mjs`, tested in `scripts/eslint-oop.test.ts`.

| Script                    | Fails when                                                                                                                         | Where      |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| `scripts/slow-tests.mjs`  | an untagged unit test takes over 2.5 s (`pnpm check:slow report.json`)                                                             | CI `unit`  |
| `scripts/check-build.mjs` | the build holds the test hook, `/resume` loads over 200 KB gzipped of JS, or holds an email, phone or address (`pnpm check:build`) | CI `build` |
| `content/leaks.test.ts`   | any content JSON holds an email, phone number or address                                                                           | Unit       |

Weekly: `security.yml` (`pnpm audit --prod`, CodeQL) and Dependabot (`.github/dependabot.yml`, one grouped pull request each for npm and Actions).

## CI (`.github/workflows/build.yml`)

- `check` (svelte-check, whole-repo lint, plans), `unit`, `integration`, `e2e` and `build` are
  separate jobs, so a run lasts as long as the slowest. A called run (deploy) passes only if all do.
- **pre-commit** (seconds) lints only staged files (`lint-staged`), runs `check`, `knip`, `depcruise`,
  `dup`, `plans:check` and `test:changed`: the unit tier only. **pre-push** (every tier, cheapest first) runs the
  whole-repo `lint`, `check`, `test:coverage` (unit), `test:integration` and `e2e`. CI runs the same as separate jobs
  (the `e2e` job allows 60 minutes and each browser test three times its local limit), and so does `pnpm verify`.
- **Coverage floors** (`vite.config.ts` `coverage.thresholds`, raised 2026-12-19, owner: **90% on all four
  metrics, for the whole and for every folder of `src/lib`**; held higher where the layer reaches higher:
  whole lines 96, statements 95, functions 94, branches 90; `core` 97, `content` 99, `engine` 98, `environment` 98, `kit` 96,
  `resume` 97, `visit` 95, `app` 96, `sims` 96 on lines; raised again 2026-12-30 when the coverage gaps in `engine`, `environment`, `app` and `resume` were closed: `engine` branches 95, `environment` branches 97): the unit run fails under them, in
  `pnpm test:coverage`, pre-push and CI `unit`. Raise them as coverage grows; never lower one to pass.
  Integration tests are not counted. Svelte screens count too: they are tested by mounting them in
  `happy-dom` (`*.svelte.test.ts`, the `client` project, Svelte's browser build), with the visit's own scope
  where they need it (`visitOf(...)`, then `vi.mock('#lib/core/scope-context')`) and the engine, the canvas
  and the host faked.
- **`pnpm report`** writes every analysis (coverage, ESLint with SonarJS, layout, copy-paste, dead
  code, and Stryker's score if its CI report is in `reports/mutation`) to `reports/index.html`.
  `reports/` is not committed.
- `.github/actions/setup` is the shared setup (pnpm, Node, install); each job checks out first.

- **Faking a part**: pass it in through the class's `props` (it is a prop only if a test must fake it); a part the class makes itself with `new` runs for real, or its module is mocked with `vi.mock`. There is no maker to hand in.
