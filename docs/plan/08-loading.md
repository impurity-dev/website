---
status: reviewing
priority: 8
summary: Loading is part of the state machine - a state's own `needs` machine, `Loadable`s as machines, values handed on as typed props; a rescan for other shared interfaces.
feature: features/app.md
---

# Loading

## Goal

Owner, 2026-12-17: a lot of things load in many places (fonts, the GPU check, the engine, the voxel
data). Load them once, at the top of the app's state machine, so a component does not wait on its
own. What must be waited on where it is used goes through one interface, `Loadable`. Then rescan for
other interfaces like it.

## What loads today

| What                                                                    | Where                                                                                       | Waited on by                           |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | -------------------------------------- |
| `JetBrains Mono` 400 and 700 (`document.fonts.load`, 600 ms cap)        | `app/screens/chooser/arrival.ts:58`                                                         | the chooser's arrival                  |
| The sign face (`FontFace.load`)                                         | `engine/effects/neon.ts:212`                                                                | the street's signs                     |
| WebGPU adapter                                                          | `app/screens/chooser/gpu.ts` via `GpuCheck`                                                 | the chooser's hack card                |
| The game's code (`import('#lib/app/world/Viewport.svelte')`, `./index`) | `routes/+page.svelte:193`, `app/enter.ts:6`                                                 | the page; `/resume` must never load it |
| The engine (`createEngine`)                                             | `app/world/Viewport.svelte:198`, `_storybook/stage/stage.ts:83`                             | the viewport                           |
| Street cubes, scenery, citadel voxels (memoised promises)               | `visit/street/cubes.ts:23`, `visit/city/metropolis/scenery.ts:24`, `skyline/citadel.ts:129` | `StreetSet.create`, `CityRealm.create` |
| The world is up (`world.ready`, `worldReady`)                           | `routes/+page.svelte:201`, `app/world/runner.ts:123`                                        | the identity scan's `hold`             |

## Spec

Owner, 2026-12-18: a state is itself a small machine and may be a loading state; what a state needs
to work is part of the state machine, loaded values are passed to the next state as params, and the
machine orchestrates injecting params made by one state into the next. Every state is a class with
lifecycle hooks, every machine an `XMachine`, every state an `XState`, a loading state an
`XLoadableState` (uniform names). Every machine migrates in this plan. (This replaced two earlier
designs: a `Loader` beside the machine, then a `needs` machine on a record state.)

- **`State<S, E, P, K, Next>`** (`core/state-machine.ts`): `to`, `on`, `child`, `enter(from, params)`,
  `exit(to)` (returns what the next state is given), `host` (the machine, for a state that moves by
  itself). `StateMachine<S, E, P>`: `go(to, params)`, `startAt(state, params)`, `moveTo(state, params)`
  from a handler. A per-machine alias folds the generics (`AppStateOf<K, Next>`). `Handoff` and `Passed`
  check params at compile time.
- **`LoadableMachine<T>`** (`core/loadable.ts`): `idle → running → ready | failed`, `value`, `load()`
  idempotent. **`LoadableState`** (`core/loadable-state.ts`): `loads`, `warm`, `next`, `arm()`; moves on
  when all have settled or on `patience`, handing the values on.
- **`AppMachine`** (`app/app-machine.ts`): `loading → chooser → boot → loadingScan → scan → world`.
- **Naming guard:** `new` of any `*Machine` or `*State` is allowed (`eslint.config.js`); a test checks
  machines and states are named so (task below).
- **Never:** `/resume` loads no game code; the prompt and `skip`, `ghost`, `blackout`, `/resume` stay
  reachable while anything loads (`choose` works while the chooser is still loading).
- Not built: a progress bar; retrying a failed load.

## Rescan (second part of the work)

Found by scanning method names across classes (counts of classes with the member, not yet shared
interfaces): `dispose` 52 (already `DisposableManager`), `update(dt)`/`tick` 70 (a `Ticking`
interface for `engine/` and `kit/` parts), `reset` 22 (`Resettable`), `start`/`stop` 27 (`Part`
exists in `core/state-machine.ts` for machines), `snapshot` 10 (`Snapshots<T>`), `machines()` 2 (`Mount`
sources), `locate` 4 (already `Realm`), `save`/`load` (`Persisted`, with the storage service of plan
07). The task: confirm each by reading the classes, add an interface only where two or more callers
use it as a type (a list, a registry, a director), and record the rest as "not worth one".

## Tasks

- [x] `State` class, typed param handoff, `LoadableMachine`, `LoadableState`, with tests.
- [x] `AppMachine` and its states; fonts, GPU answer, viewport code, cubes, scenery, stone, sign face and
      engine as `LoadableMachine`s; values handed to `Viewport` and `WorldHost`; `/resume` check.
- [x] Naming: `new` of `*Machine` and `*State` allowed by lint.
- [x] The rescan above, as a table in `features/architecture-review.md`.
- [x] Migrate every other machine to `XMachine` of `XState` classes, folder by folder, tests passing after
      each: `StageMachine` and the world link (`app/game.ts`), atmosphere, audio director, locale,
      departure (`app/`); character controller, host camera mode, world lifecycle (`app/world/`); legs,
      acts, presence, frame perf (`engine/`); gesture (`engine/cameras/`); wrist, waypoints (gait,
      spot), explorer, identity (verify, phases), puzzle, face expression, log view, stealth sweep,
      watcher (phases, presence, trial) (`kit/`); story (steps, tips, transmission, chase fight), hub
      (chapter, hub), city era, ambush, place hunt and fight, arcade (lessons, track), street
      (processes, crowd), break-in intrusion, blackout phases (`visit/`); topology view (`sims/`).
- [x] Remove `StateDef` and `RecordState`; every state is a `State`; test that machines and states
      follow `XMachine` / `XState` / `XLoadableState`; docs (`docs/machines/`, `AGENTS.md`, `features/`).

## Verify

- `pnpm vitest --run src/lib/core src/lib/app`, `pnpm check`, `pnpm verify` once.
- Planted bug: `Loadable.load()` starts a second run (CI only).
- Capture the chooser at 1600x900 and 390x780 on a slow network profile.

## Progress

Status `reviewing`, 2026-12-18. Every task ticked; `pnpm verify` passed on the final code (unit 2,790,
integration 2,929, e2e 35); lint, `check`, depcruise, knip and `plans:check` clean.

**Core (`core/`).** `State` abstract class (`to`, `on`, `child`, `enter(from, params)`, `exit(to)`);
typed params (`ParamMap`, `Passed`, `Handoff`, `moveTo`, `go(to, params)`, `startAt(state, params)`);
`statesOf(names, make)`. `LoadableMachine` (replaces `Loadable`/`Needs`), `LoadableState`.
`StateDef`, `RecordState` and `needs` removed. Tests: `state.test.ts`, `loadable.test.ts`,
`machine-naming.test.ts`; `_test/states.ts` (`TestMachine`) builds inline states for core tests.

**Migrated, by folder** (46 machines):

- `app/`: `AppMachine`, `StageMachine` (blackout takes `{ held }`), `WorldLinkMachine`,
  `AtmosphereMachine` with `WhereMachine` and `JukeboxMachine`, `EarMachine`, `LocaleMachine`,
  `DepartureMachine`; `world/`: `StanceMachine`, `CameraMachine`, `ViewportMachine`.
- `engine/`: `LegMovesMachine`, `ArmActsMachine`, `ArmsMachine`, `PerfMachine`, `PostureMachine`.
- `kit/`: `WristMachine`, `WalkerMachine`, `GaitMachine`, `ExplorerMachine`, `ScanMachine`,
  `ScanPhaseMachine`, `PuzzleMachine`, `ExpressionMachine`, `LogMachine`, `SweepMachine`,
  `WatcherMachine`, `TrialMachine`, `PresenceMachine`.
- `visit/`: `StoryMachine`, `TipsMachine`, `CallMachine`, `ChaseFightMachine`, `ChapterMachine`,
  `HubMachine`, `EraMachine`, `AmbushMachine`, `PlaceHuntMachine`, `PlaceFightMachine`,
  `LessonsMachine`, `TrackMachine`, `HuskMachine`, `FolkMachine`, `IntrusionMachine`, `FightMachine`.
- `sims/`: `MapViewMachine`.

**Loading.** Fonts, GPU check, viewport code, street cubes, scenery, stone, sign face and engine are
`LoadableMachine`s; the chooser, scan and world are handed what loaded. `/resume` loads none of it
(e2e). Chooser captured at 1600x900 and 390x780 on a slow network (then deleted).

**Also done at the owner's request.** `src/lib/test` is `src/lib/_test`; `src/lib/_storybook` holds
story helpers and the old `engine/stage` (`StageView`, plinth, controls, structures).

**Decisions awaiting the owner.** Lint allows `new` of any `*Machine` / `*State`. Owner members that
states need are public (no closures). `Puzzle` is itself a `Part` (has `path`).

**Not run.** `test:mutations` (CI only).

## Review

**What changed.** Loading is now part of the state machines. Every state of every machine is a class
(`XState`); machines are `XMachine`; a state that waits on loads is an `XLoadableState`. A move can hand
params to the next state, typed per machine: the chooser is handed the GPU's answer, the scan and the
world are handed the code and assets, the blackout is handed what the visitor carries. All 46 machines
migrated; `StateDef` is gone; `machine-naming.test.ts` holds the names. Fonts, GPU check, viewport
code, street cubes, scenery, stone, sign face and engine are `LoadableMachine`s. `/resume` loads none
of it (e2e checks).

**Look at.** The chooser on a slow connection (title first, cards fill in as fonts and GPU arrive); the
admin map jumps (☰ menu → State map: any group, any button), which now wait for the world to load.

**Also done at your request.** `src/lib/_test/` (was `test/`) and `src/lib/_storybook/` (story scope,
bus, exhibit docs, and the plinth / `StageView` that were `engine/stage`).

**Decisions to confirm.** Lint now allows `new` of any `*Machine` / `*State` class (so the naming is
load-bearing). Where a state needs its owner's data, the owner's members are public (marked for its
states) rather than passed as closures.

**Not run.** `test:mutations` (CI only); the planted bug in Verify is CI-only.
