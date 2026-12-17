# Testing: a hierarchy of tests

[Documents](../README.md) · Browser tests: [e2e](e2e.md)

Cheapest first. **The unit tier is run constantly, so it stays fast**; the rest are for the end of
a piece of work or for CI (owner, 2026-12-14).

```mermaid
flowchart LR
  unit["1 unit<br/>seconds, every change"] --> verify["2 verification<br/>integration + browser jumps"] --> ci["3 CI only<br/>planted bugs, full playthrough"]
```

| Tier           | Command                 | Holds                                              | Run                                 |
| -------------- | ----------------------- | -------------------------------------------------- | ----------------------------------- |
| 1 Unit         | `pnpm test:unit`        | Watch, only the tests the edit touches             | While editing                       |
| 1 Unit         | `pnpm test:changed`     | Unit tests of files changed since the last commit  | Before a commit                     |
| 1 Unit         | `pnpm test`             | Every unit test                                    | Pre-commit hook, CI `unit`          |
| 2 Verification | `pnpm test:integration` | Tests made with `integration()`: sweeps, long sims | `pnpm verify`, CI `integration`     |
| 2 Verification | `pnpm e2e`              | Browser jump specs ([e2e](e2e.md))                 | `pnpm verify`, CI `e2e`             |
| 2 Verification | `pnpm verify`           | format, lint, check, plans, 1 and 2 above          | Work finished, once                 |
| 3 CI only      | `pnpm test:mutations`   | Planted bugs (both kinds of test)                  | `mutations.yml`, never locally      |
| 3 CI only      | `pnpm e2e:full`         | The whole visit from the chooser, ~15 min          | `e2e-full.yml`, nightly and by hand |

## Rules

- **A unit test finishes in under a second** (10 s is its limit). Anything that sweeps every seed,
  every landmark, builds a district or runs minutes of a simulated city is tier 2: register it
  with `integration('…', () => {})` (`#lib/test/integration`), beside its code. It exists only under
  `pnpm test:integration` (`INTEGRATION=1`), so `pnpm test` never reports it skipped. A suite of
  only such tests uses `describeIntegration`; a file of only sweeps is named `*.integration.test.ts`.
- `integration()` sets the 120 s limit: never add a timeout of your own, and never lengthen a
  unit test's to make it pass. Make it an `integration`, or make it smaller.
- A new slow test is found by running `pnpm vitest --run --reporter=json --outputFile=/tmp/t.json`
  and sorting by duration; a test over 1 s becomes an `integration`.
- `scripts/mutate.mjs` runs files without the filter, so a planted bug may be caught by either tier.
- Tests cost their first load: the first untagged test of a file may pay for building the world's
  code (about 3 s in `street-set.test.ts`). Do not move it to `integration` for that.

## Where tests and fixtures live

- A test sits beside its code (`x.test.ts`), a story beside what it shows, a fixture as
  `<Unit>.exhibits.ts` or `Structures.exhibits.ts`.
- `src/lib/test/` is the one folder outside the layers: shared mocks (`lite-mock.ts`) for tests only.

## Guards (scripts)

| Script                    | Fails when                                                                                                                         | Where      |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| `scripts/slow-tests.mjs`  | an untagged unit test takes over 2.5 s (`pnpm check:slow report.json`)                                                             | CI `unit`  |
| `scripts/check-build.mjs` | the build holds the test hook, `/resume` loads over 200 KB gzipped of JS, or holds an email, phone or address (`pnpm check:build`) | CI `build` |
| `content/leaks.test.ts`   | any content JSON holds an email, phone number or address                                                                           | Unit       |

Weekly: `security.yml` (`pnpm audit --prod`, CodeQL) and Dependabot (`.github/dependabot.yml`).

## CI (`.github/workflows/build.yml`)

- `check` (svelte-check, whole-repo lint, plans), `unit`, `integration`, `e2e` and `build` are
  separate jobs, so a run lasts as long as the slowest. A called run (deploy) passes only if all do.
- The pre-commit hook lints only staged files (`lint-staged`) and runs tier 1 only; `check`'s
  `pnpm lint` is the whole-repo sweep.
- `.github/actions/setup` is the shared setup (pnpm, Node, install); each job checks out first.
