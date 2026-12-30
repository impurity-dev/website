---
name: workflow
description: How work moves through this repo, cheapest check to dearest, so a mistake is caught where it costs least. Use when starting a feature or fix, before committing, when deciding which check to run or where a new rule belongs, or when asked how we verify, test or gate changes.
---

# Workflow: shift left

A mistake costs more the later it is found. Put every rule at the **earliest, cheapest** step that can
hold it, run the cheap steps constantly and the dear ones once. Do the steps in order; **fix a
failure at the step that found it** before going on (`AGENTS.md`).

```mermaid
flowchart TD
  spec["1 Spec<br/>seconds, free<br/>plan file, feature doc, DESIGN"]
  --> write["2 Write<br/>the coding guidelines, as you type<br/>editor: types, ESLint, Prettier"]
  --> inner["3 Inner loop<br/>seconds<br/>vitest on the folder, pnpm check"]
  --> commit["4 Commit<br/>~30 s, automatic<br/>lint-staged, check, knip, depcruise, dup, plans:check, test:changed"]
  --> push["4b Push<br/>a minute or two, automatic<br/>lint, check, test:coverage with floors"]
  --> verify["5 Verify<br/>minutes, once per piece of work<br/>pnpm verify: lint, integration, e2e"]
  --> look["6 Look<br/>minutes, visible work only<br/>build + preview, captures at 1600x900 and 390x780"]
  --> ci["7 CI<br/>every push<br/>build.yml: the same checks, clean machine, build caps, links"]
  --> late["8 Scheduled<br/>hours, off the critical path<br/>Stryker mutations, e2e:full, CodeQL, audit"]
```

A check that fails late should have a twin earlier. If CI or a reviewer finds something a cheaper
step could have, **move the rule left** (a lint rule, a dependency-cruiser rule, a unit test) in the
same change that fixes it.

## 1 Spec: before code

- Read the feature's doc in `docs/features/` and the plan in `docs/plan/` (`docs/README.md`
  lists them). A feature without a doc gets one, and a row in `docs/README.md`.
- `docs/DESIGN.md` binds. A change that contradicts it is a question for the owner, not a decision.
- Never drop, swap or postpone a plan item without asking.

## 2 Write: the coding guidelines

Held in the head while typing; each is also checked later, so a slip is caught either way.
**Read `docs/CODEQUALITY.md` first**, then `AGENTS.md` "Rules everywhere".

| Guideline                                                                                                                    | Where it is written                                          | Caught by                                                                                                             |
| ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| Teardown through `Lifecycle` (`own`, `listen`, `handle`); no hand-made `DisposableManager`                                   | `docs/CODEQUALITY.md`                                        | ESLint `no-restricted-syntax`                                                                                         |
| A thing with ways to act on it is a class, not a function returning an object of functions                                   | `docs/CODEQUALITY.md`                                        | ESLint `oop/no-object-of-functions` (baseline)                                                                        |
| A class takes nothing or one `props: <Class>Props`; services are members of what is passed in                                | `AGENTS.md`, `docs/CODEQUALITY.md`                           | ESLint `oop/constructor-props`, `oop/no-closure-props` (baseline)                                                     |
| **Inject what a test must fake**; `new` the rest where it is used, no maker                                                  | `docs/features/app.md` (Injection)                           | `app/game/services.test.ts`                                                                                           |
| Only `app/` and `core/` know `Scope`; services come from `app/game/services.ts`                                              | `docs/features/app.md`                                       | ESLint `no-restricted-imports`                                                                                        |
| Layers, chapters, doors (`index.ts`, `ui.ts`, `world.ts`); `#lib/...` imports, `./x` inside one folder                       | `AGENTS.md` "Layout", `docs/features/architecture-review.md` | `scripts/dependency-cruiser.mjs`, ESLint                                                                              |
| The plain résumé loads no game and no Babylon; `/resume` works without JavaScript                                            | `AGENTS.md`                                                  | `scripts/dependency-cruiser.loaded.mjs`, `check:build`, e2e                                                           |
| Change things over the buses, a part sending as itself; only `Game` starts a stage; anything with stages is a `StateMachine` | `AGENTS.md`, `docs/features/messaging.md`, `docs/machines/`  | `PEERS` in `scripts/dependency-cruiser.mjs` (imports), `core/messaging/names.test.ts`, `game-senders.test.ts`, review |
| Rules are pure and seeded; screens and 3D read them                                                                          | `AGENTS.md`                                                  | unit tests, mutation score                                                                                            |
| Fix what a rule finds; a disable names the rule and the reason, at the line or block                                         | `docs/CODEQUALITY.md`                                        | ESLint `eslint-comments` (reason required, none unused)                                                               |
| No copy-paste; no dead exports; no duplicated branches or functions                                                          | `docs/CODEQUALITY.md`                                        | `jscpd`, `knip`, SonarJS                                                                                              |
| Keep only what would impress a recruiter; never invent résumé details, never add contact details                             | `AGENTS.md`                                                  | `content/source.test.ts`, `check:build`                                                                               |
| Words: a scene is only the Babylon scene; first person; name a state by its path                                             | `AGENTS.md`, `docs/README.md` Terms                          | ESLint (`scene`), review                                                                                              |

## 2b Hooks: the harness checks as you write

`.claude/settings.json` runs `scripts/agent-check.mjs`: after each edit of a `src` or `e2e` `.ts`/`.svelte`
file it runs eslint on that file (about 5 s; a finding comes back as exit 2: fix it now), and when you try to
stop it runs `pnpm check` and `pnpm test:changed` (blocks once; if it still fails, say "not done"). Never
`--no-verify` it away, and never edit the hook to pass.

## 3 Inner loop: seconds, run constantly

Write the test with the rule (`docs/features/testing.md`): a unit test is short, a sweep is an
`integration()`.

- `pnpm vitest --run <folder>` or `pnpm test:changed`: the unit tests of what you touched.
- `pnpm check`: types and Svelte.
- `pnpm exec eslint <file>`: after a structural change (a new class, a new import).

## 4 Commit and push: automatic, never bypassed

- **Commit** (`.husky/pre-commit`, seconds): fixes staged files, then `check`, `knip`, `depcruise`,
  `dup`, `plans:check`, and `test:changed` (only the tests of what changed).
- **Push** (`.husky/pre-push`, every tier, cheapest first): the whole-repo `lint`, `check`, every unit
  test **with coverage** (`pnpm test:coverage` fails under the floors in `vite.config.ts`, which only go
  up), then `test:integration`, then `e2e`. CI runs the same tiers as separate jobs.

A failure in either is fixed, not skipped (`--no-verify` is not used).

## 5 Verify: once, when the piece of work is finished

`pnpm verify` runs format, lint (Prettier, ESLint with SonarJS, knip), `depcruise`, `dup`, `check`,
`plans:check`, unit, integration and the e2e jump specs. `pnpm report` gathers every analysis
(coverage, ESLint, layout, copy-paste, dead code, mutation) into `reports/index.html`, which is not
committed. **A plan is done only when every task is
done and this passes.** Say plainly what was not run.

## 6 Look: only for visible work

`pnpm build` then `pnpm preview` (restart it after a build): captures at 1600x900 and 390x780 with
`chrome-headless-shell --mute-audio`. Capture only what changed; replay the whole opening only when
a goal closes. **Clean up** captures, scratch scripts, `test-results/` and the preview server.

## 7 CI: every push

`.github/workflows/build.yml` repeats 4 and 5 on a clean machine (`check`, `unit`, `integration`,
`e2e`, `build`) and adds what only a build can show: bundle caps and no contact detail in
`/resume` (`pnpm check:build`), dead external links (`pnpm check:links`, a warning), and a unit test
over 2.5 s (`pnpm check:slow`).

## 8 Scheduled: slow, off the critical path

- **Mutation testing** (`scripts/stryker.config.mjs`, `mutations.yml`): changes the rules in small ways;
  the unit tests must go red. A surviving mutant means a missing assertion: add the test (step 3)
  and the next run is quieter. **Never run `pnpm test:mutations` locally** (owner, 2026-12-07).
- `e2e:full` plays the whole visit; CodeQL and `pnpm audit` run weekly (`security.yml`).

## Where a new rule goes

Cheapest step that can state it: a **type** or **ESLint / dependency-cruiser rule** (steps 2 and 4)
before a **unit test** (3), before an **integration or e2e test** (5), before a **review note** (7).
A rule only a person can check goes in `docs/CODEQUALITY.md` with the reason, and the owner says
whether it is worth a rule.
