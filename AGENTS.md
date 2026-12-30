# AGENTS.md

A voxel cyberpunk rendering of the owner's résumé: SvelteKit (Svelte 5 runes, Tailwind v4,
`hacker-*` theme in `src/routes/layout.css`), a retro terminal over a WebGPU viewport, and a plain
`/resume` page.

## Keep this file lean

Loaded into every session: commands, the layout, rules across features. **Under 150 lines.** How a
feature works goes in `docs/features/`. Before adding a line ask: would a mistake follow without it?

## Docs

Start at `docs/README.md`: one doc per feature in `docs/features/` (read it before changing the feature, update it
in the same change; a Mermaid diagram first, under 200 lines: `src/lib/docs.test.ts`); machines are drawn in
`docs/machines/`; `docs/DESIGN.md` binds. Plans: `docs/plan/README.md` (a finished plan's file is deleted).

- **Do a whole plan, then hand it over for review** (owner, 2026-12-12): no stopping per task; if you must pause, say what is done and what is left.
- **Never drop, swap or postpone a plan item without asking the owner.**
- **A plan is done only when every task is done and `pnpm verify` passes** (owner, 2026-12-18). Never
  call it done, finished or "the rest is deliberate" while any task, exception or check is open:
  say "not done: <what is left>" and keep working. A narrower reading of a task is a drop; ask.

## Copy this (each has a test beside it; update the table first when one changes)

| Pattern                      | Copy                                                                      | Why                                              |
| ---------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------ |
| An item and its batch        | `engine/effects/surface/hologram-batch.ts` (`engine/instancing/batch.ts`) | one class per thing, a batch to draw them        |
| A machine and its states     | `player/head/gesture.ts`                                                  | `XMachine` of `XState` classes, params handed on |
| A unit with its doors        | `kit/waypoints/` (`index.ts`)                                             | what outside may import, and nothing else        |
| A class with `props`         | `engine/effects/light/neon.ts` (`NeonSigns`)                              | one `props: NeonSignsProps`, services as members |
| Teardown through `Lifecycle` | `engine/effects/particles/shot-dissolve.ts` (`Dissolve`)                  | `ownSubscriber`, nothing hand-freed              |

## Commands

Package manager is **pnpm**, never bun or npm.

```sh
pnpm dev              # port 5173
pnpm build
pnpm check            # svelte-check
pnpm lint             # prettier + eslint (one config; `oop/*` has no exceptions, and `eslint-suppressions.json` is empty: never add to it) + knip (pnpm format fixes)
pnpm depcruise        # the layout: layers, chapters, doors, no Babylon in a door (scripts/dependency-cruiser.mjs)
pnpm dup              # copy-paste, under 1 % (.jscpd.json)
pnpm test             # unit tests, once: short, run constantly (docs/features/testing.md)
pnpm test:changed     # unit tests of what changed
pnpm test:coverage    # every unit test with coverage; fails under the floors in vite.config.ts
pnpm report           # every analysis into reports/index.html (not committed); --quick skips the tests
pnpm test:integration # tagged integration: sweeps, long sims; verification and CI
pnpm verify           # work finished: format, lint, depcruise, dup, check, plans, test, integration, e2e
pnpm e2e              # Playwright jump specs; e2e:full plays the whole visit (docs/features/e2e.md)
pnpm test:mutations   # Stryker mutation testing; CI only
pnpm storybook        # port 6006 (docs/features/storybook.md)
pnpm plans            # regenerate the board in docs/PLAN.md
pnpm vitest --run path/to/file.test.ts    # or -t "name"
```

Two husky hooks (`.husky/`, installed by `pnpm install`); fix a failure, don't bypass it with `--no-verify`:

- **pre-commit**, seconds: auto-fixes staged files (`lint-staged`: eslint --fix, prettier --write), then
  `check`, `knip`, `depcruise`, `dup` (jscpd), `plans:check` and `test:changed`: the unit tier only.
- **pre-push**, every tier, cheapest first: the whole-repo `lint`, `check`, `test:coverage` (unit; fails
  under the coverage floors, which only go up), `test:integration`, then `e2e`. CI runs the same.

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
- `src/lib/layout.test.ts` holds the layout (`docs/features/layout.md`): 12 files a folder, one meaning per file name.
- Each folder of `kit`, `sims`, `visit`, `player` (and each part of `city`) is a unit: no cycles; from
  outside import only the files `x/index.ts` (rules, data), `x/ui.ts` (screens) or `x/world.ts`
  (Babylon). Every unit has an `index.ts`; its other role files are `serve.ts` (shown by `index`),
  `messages.ts` and `stages.ts` (a machine). Sub-folders are groups, one deep, never imported from
  outside; `engine/math` has no `index.ts` (import the file). `*.worker.ts` keeps its suffix.
- Imports are `#lib/...`; `./x` only inside one folder, never `../`. A _realm_ is a scene a chapter
  hands the engine, a _set_ the 3D set of one place; `create*` makes an object, `build*` returns data, `serve*` starts a unit.
- Units of one layer import only their `PEERS` (`scripts/dependency-cruiser.mjs`); a chapter never imports another except the `CROSSINGS` in the test. A new one needs a reason and
  the owner's say.

## Rules everywhere

**Product**

- **Never lock content.** `skip`, `ghost`, `blackout` and `/resume` always work, and the terminal prompt
  is always reachable; `cd` works once the opening is over (during it `/home/tyler` is `Permission denied`).
- The reader may be a recruiter: keep only what would impress one.
- Don't invent résumé details (source: `content/`, `resume.pdf`, or the owner). Never add a phone
  number, address or email.
- **Pointing the owner at something to see:** say "☰ menu → State map → group X → button Y"
  (`app/admin/destinations.ts`), never a node id like `beat:flee1`.
- First person everywhere; your arms and the wrist deck on one are all that is seen of you. **"Cinematic" is a structured sequence** (owner, 2026-12-26): beats of camera, hands and legs together (`docs/features/cinema.md`), never a lone tween.

**Code**

- A _scene_ is only the Babylon scene; a state is named by its path `app:world:stages:opening`.
- Anything with stages is a `core/machine/state-machine.ts` machine, an `XMachine` of `XState` classes (`XLoadableState`
  when it waits on loads); a move hands typed params to the next state. `machine-naming.test.ts` holds the names.
- Follow `docs/CODEQUALITY.md`: teardown through `DisposableManager`; things with ways to act on
  them are classes, never a function returning an object of functions.
- Change things over the buses (commands to one handler, events to any): a part talks as itself (`messages.as('<unit>')`), the app's loads are asked of the app bus (`docs/features/messaging.md`), not by calling rule
  objects. Raw browser things (audio context, frame, size, storage) are `BrowserService`'s, handed in (DI); the bus is for event-like things. Only the game (`app/game/game.ts`) starts or stops a stage.
- What the visitor asked of the page (reduced motion) is `core/runtime/settings.ts` `Settings`, made once
  at the root and passed in; nothing reads `matchMedia` itself.
- A class's constructor takes one `private readonly props: ClassProps`; anything service-like (settings,
  storage) is a member of an object passed in, never a `() => T` closure prop.
- Rules are pure and seeded; screens and 3D read them.
- Rendering is `@babylonjs/lite`, **not** `@babylonjs/core`. WGSL only.
- `/resume` must work without JavaScript and never load the game.

## Workflow: quick checks early, slow ones last

The pipeline, cheapest check to dearest, is the `workflow` skill (`.claude/skills/workflow/SKILL.md`): follow
it, and move a rule left when a late check finds what an early one could have.

- While editing (seconds): `pnpm vitest --run <folder>`, `pnpm test:changed`, `pnpm check`.
- Finished (minutes): `pnpm verify`. Visible work: captures at 1600x900 and 390x780 (`chrome-headless-shell`, `--mute-audio`).
- CI only: `pnpm test:mutations` (never locally, owner 2026-12-07), `pnpm e2e:full`.
- A new rule gets its test with it; a surviving CI mutant is a missing assertion. Fix a failure at the step that found it.
- Before you stop, say plainly what is **not** done or not run; never round it up to done.
- Capture only what changed, from `pnpm build` + `pnpm preview` (restart it after a build): `pnpm dev` can serve stale styles.
- **Clean up before you stop** (owner, 2026-12-10, 2026-12-15): delete captures, scratch scripts and
  their output, `test-results/`, background-task logs and any preview server you started. Leave
  nothing in the scratchpad, `/tmp` or the repo.
