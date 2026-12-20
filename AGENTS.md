# AGENTS.md

A voxel cyberpunk rendering of the owner's résumé: SvelteKit (Svelte 5 runes, Tailwind v4,
`hacker-*` theme in `src/routes/layout.css`), a retro terminal over a WebGPU viewport, and a plain
`/resume` page.

## Keep this file lean

This file is loaded into every session. It holds only commands, the layout, and rules that apply
across features. **Target: under 150 lines.**

- How a feature works goes in its doc under `docs/features/`, not here. Before adding a line, ask:
  would a mistake follow in unrelated work without it? Replace stale lines; don't append.

## Docs

Start at `docs/README.md`.

- **One doc per feature we work on**, in `docs/features/`. Read it before changing the feature;
  update it in the same change. New feature: new doc, and a row in `docs/README.md`.
- **Every doc is robust but concise:** a Mermaid diagram first where there is a flow or structure,
  then short bullets and tables: files, rules, gotchas, what is not built. No narrative or build
  diaries, no restating code, say each thing once, aim under 100 lines.
- State machines are drawn in `docs/machines/`; change a diagram with its moves.
- `docs/PLAN.md` is the board; **one file per feature in `docs/plan/`**, its state (`todo`,
  `inprogress`, `reviewing`, `done`) in its front matter. A plan is executable: spec, tasks, verify,
  review. Move its state as work moves and run `pnpm plans` (see `docs/plan/README.md`).
  Every plan has a number (`NN-slug.md`); `pnpm plans` keeps it, never strip it. **A finished
  plan's file is deleted** (owner, 2026-12-15): what outlives it goes in its `features/` doc.
  `docs/DESIGN.md` is the design that binds.
- **Do a whole plan, then hand it over for review** (owner, 2026-12-12): no stopping per task. If you
  must pause, say what is done and what is left.
- **Never drop, swap or postpone a plan item without asking the owner.**
- **A plan is done only when every task is done and `pnpm verify` passes** (owner, 2026-12-18). Never
  call it done, finished or "the rest is deliberate" while any task, exception or check is open:
  say "not done: <what is left>" and keep working. A narrower reading of a task is a drop; ask.

## Commands

Package manager is **pnpm**, never bun or npm.

```sh
pnpm dev              # port 5173
pnpm build
pnpm check            # svelte-check
pnpm lint             # prettier + eslint (one config, no per-file exceptions) + knip (pnpm format fixes)
pnpm depcruise        # the layout: layers, chapters, doors, no Babylon in a door (scripts/dependency-cruiser.mjs)
pnpm dup              # copy-paste, under 1 % (.jscpd.json)
pnpm test             # unit tests, once: short, run constantly (docs/features/testing.md)
pnpm test:changed     # unit tests of what changed
pnpm test:coverage    # every unit test with coverage; fails under the floors in vite.config.ts
pnpm report           # every analysis into reports/index.html (not committed); --quick skips the tests
pnpm test:integration # tagged integration: sweeps, long sims; verification and CI
pnpm verify           # work finished: format, lint, depcruise, dup, check, plans, test, integration, e2e
pnpm test:unit        # unit, watch
pnpm e2e              # Playwright jump specs; e2e:full plays the whole visit (docs/features/e2e.md)
pnpm test:mutations   # Stryker mutation testing; CI only
pnpm storybook        # port 6006 (docs/features/storybook.md); build-storybook builds it
pnpm plans            # regenerate the board in docs/PLAN.md
pnpm vitest --run path/to/file.test.ts    # or -t "name"
```

Two husky hooks (`.husky/`, installed by `pnpm install`); fix a failure, don't bypass it with `--no-verify`:

- **pre-commit**, seconds: auto-fixes staged files (`lint-staged`: eslint --fix, prettier --write), then
  `check`, `knip`, `depcruise`, `dup` (jscpd), `plans:check` and `test:changed`.
- **pre-push**, a minute or two: the whole-repo `lint`, `check` and `test:coverage` (the build fails
  under the coverage floors, which only go up). `test:integration` and `e2e` run in CI.

Vitest (`vite.config.ts`): `server` (Node) and `client` (`*.svelte.test.ts`) projects; every test
must assert. **A unit test is short** (about 2 s at most): a sweep or long simulation is tagged
`integration()` (`#lib/_test/integration`) and runs under `pnpm test:integration`, never with a long timeout.

## Layout of `src/lib` (`scripts/dependency-cruiser.mjs` enforces it)

```mermaid
flowchart LR
  core --> content --> engine --> environment --> kit --> visit --> player --> app --> routes
  content --> sims --> kit
  sims --> resume --> routes
  kit --> resume
```

| Folder                  | Holds                                                                                                                                                           |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `core/`                 | `machine`, `lifecycle`, `data`, `runtime`, `messaging`: state machine, scope, rng, settings, buses                                                              |
| `content/`              | Résumé words (JSON), checks, locations, virtual file system, glyphs                                                                                             |
| `engine/`               | Shared 3D; knows no game part                                                                                                                                   |
| `environment/`          | Reusable objects for what a place is made of: `base`, `compound`, `complex`, driven through `control` (`docs/features/environment.md`)                          |
| `sims/`                 | `system` (city engine), `topology`: pure simulators                                                                                                             |
| `kit/`                  | Game parts shared by chapters (`waypoints`, `shell`, `explore`, `watcher`, …)                                                                                   |
| `visit/`                | A folder per chapter: `breakin`, `story`, `street`, `arcade`, `later`, `city`, `blackout`                                                                       |
| `player/`               | The visitor's body: `camera`, `head`, `feet`, `body` (arms, legs), `wrist` (deck); `Player` composes them                                                       |
| `resume/`               | Plain résumé page, its terminal, and `viz` (the pipeline and platform sim views)                                                                                |
| `app/`                  | Wiring only: game, clock, messages, world host                                                                                                                  |
| `_test/`, `_storybook/` | Test helpers and Storybook-only code (the plinth, `StageView`, story scopes); the game never imports them. Stories and exhibits sit in their unit's `_stories/` |

- `resume` never imports `engine` or `visit`. Nothing imports `app`: pass things in. `environment` imports only
  `core` and `engine`, knows no chapter, text or bus, and is driven through generic contracts.
- `src/lib/layout.test.ts` holds the layout (`docs/features/layout.md`): 12 source files a folder at most, one
  meaning per file name, stories in `_stories/`.
- Each folder of `kit`, `sims`, `visit`, `player` (and each part of `city`) is a unit: no cycles; from
  outside import only the files `x/index.ts` (rules, data), `x/ui.ts` (screens) or `x/world.ts`
  (Babylon). Every unit has an `index.ts`; its other role files are `serve.ts` (shown by `index`),
  `messages.ts` and `stages.ts` (a machine). Sub-folders are groups, one deep, never imported from
  outside; `engine/math` has no `index.ts` (import the file). `*.worker.ts` keeps its suffix.
- Imports are `#lib/...`; `./x` only inside one folder, never `../` (ESLint). Words: a _realm_ is
  a scene a chapter hands the engine, a _set_ the 3D set of one place, `world.ts` only the role
  file; `create*` makes an object, `build*` returns data, `serve*` starts a unit.
- A chapter never imports another except the `CROSSINGS` in the test. A new one needs a reason and
  the owner's say.

## Rules everywhere

**Product**

- **Never lock content.** `skip`, `ghost`, `blackout` and `/resume` always work; `cd` does once
  the opening is over (during it `/home/tyler` is `Permission denied`).
- The terminal prompt is always reachable.
- The reader may be a recruiter: keep only what would impress one.
- Don't invent résumé details (source: `content/`, `resume.pdf`, or the owner). Never add a phone
  number, address or email.
- **Pointing the owner at something to see:** say "☰ menu → State map → group X → button Y" (as the map
  shows them, `app/admin/destinations.ts`), never a node id like `beat:flee1`.
- First person everywhere; your arms and the wrist deck on one are all that is seen of you.

**Code**

- A _scene_ is only the Babylon scene; a state is named by its path `app:world:stages:opening`
  (`docs/README.md` Terms).
- Anything with stages is a `core/machine/state-machine.ts` machine: no loose flags, no other kind of machine.
  Every machine is an `XMachine` of `XState` classes (`XLoadableState` when it waits on loads); a move
  hands params to the next state, typed per machine. `machine-naming.test.ts` holds the names.
- Follow `docs/CODEQUALITY.md`: teardown through `DisposableManager`; things with ways to act on
  them are classes, never a function returning an object of functions.
- Change things over the buses (commands to one handler, events to any), not by calling rule
  objects. Only the game (`app/game/game.ts`) starts or stops a stage.
- What the visitor asked of the page (reduced motion) is `core/runtime/settings.ts` `Settings`, made once
  at the root and passed in; nothing reads `matchMedia` itself.
- A class's constructor takes one `private readonly props: ClassProps` (the type named for the
  class); anything service-like (settings, storage) is a member of an object passed in, never a
  `() => T` closure prop (plan 07 converts the rest).
- Rules are pure and seeded; screens and 3D read them.
- Rendering is `@babylonjs/lite`, **not** `@babylonjs/core`. WGSL only.
- `/resume` must work without JavaScript and never load the game.

## Workflow: quick checks early, slow ones last

The whole pipeline, cheapest check to dearest, with the coding guidelines each step holds, is the
`workflow` skill (`.claude/skills/workflow/SKILL.md`): follow it, and move a rule left when a
late check finds what an early one could have.

| When          | Run                                                                                | Takes   |
| ------------- | ---------------------------------------------------------------------------------- | ------- |
| While editing | `pnpm vitest --run <folder>`, `pnpm test:changed`, `pnpm check`                    | seconds |
| Finished      | `pnpm verify` (format, lint, depcruise, dup, check, plans, unit, integration, e2e) | minutes |
| Visible work  | Captures at 1600x900 and 390x780 (`chrome-headless-shell`, `--mute-audio`)         | minutes |
| CI only       | `pnpm test:mutations` (never locally, owner 2026-12-07), `pnpm e2e:full`           | long    |

- A new rule gets its test with it; a surviving mutant in the CI mutation report (`scripts/stryker.config.mjs`) is a missing assertion.
- Before you stop, say plainly what is **not** done or not run; never round it up to done.
- Fix a failure at the step that found it before going on.
- Capture only what changed; replay the whole opening only when a goal closes.
- Capture from `pnpm build` + `pnpm preview` (restart preview after a build): `pnpm dev` can
  serve stale styles.
- **Clean up before you stop** (owner, 2026-12-10, 2026-12-15): delete captures, scratch scripts and
  their output, `test-results/`, background-task logs and any preview server you started. Leave
  nothing in the scratchpad, `/tmp` or the repo.
