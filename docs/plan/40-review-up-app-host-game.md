---
status: todo
priority: 40
summary: Review bottom-up 25 of 26, app: the host, frame systems and game; 23 files, 3570 lines.
needs: [review-up-app-base]
---

# Review bottom-up 25 of 26: app: the host, frame systems and game

## Goal

WorldHost, FrameSystems, Viewport and the Game that starts and stops stages.

Owner, 2026-12-28: review bottom up, and start to untangle this: collections of files from the simplest components to the most complex, so each is untangled before what stands on it. The earlier top-down reviews (the god objects: StreetSet, Chase, WorldHost) come last, once everything they stand on has been walked.

This tier is **23 files, 3570 lines, 5 over 300 lines (⚑)**. It may import only earlier tiers (`app/admin`, `app/audio`, `app/host`, `app/stage`, `content`, `core/data`, `core/lifecycle`, `core/machine`, `core/messaging`, `core/runtime`, `engine/cameras`, `engine/effects`, `engine/perf`, `engine/scene`, `engine/shaders`, `engine/voxels`, `kit/audio`, `kit/explore`, `kit/face`, `kit/identity`, `kit/rewards`, `kit/shell`, `kit/watcher`, `player`, `player/feet`, `player/head`, `player/wrist`, `sims/system`, `sims/topology`, `visit/arcade`, `visit/blackout`, `visit/breakin`, `visit/city`, `visit/later`, `visit/story`, `visit/street`). Nothing is changed until the owner has decided each point in "For the 1:1".

## Spec

The collection to review is the table below.

Walk it in the order below: **Lv** is the file's depth among this tier's own imports (0 imports nothing here; a higher level stands on lower ones). **Used by** counts every file in `src/lib` that imports it, **Imports** what it imports. A file with a high Used by is the costly one to change; read it with its co-located `*.test.ts` and `_stories/`.

| Lv  | File                          | Lines | Used by | Imports |
| --- | ----------------------------- | ----- | ------- | ------- |
| 0   | `app/game/enter.ts`           | 15    | 0       | 1       |
| 0   | `app/game/game-clock.ts`      | 11    | 0       | 0       |
| 0   | `app/game/game-commands.ts`   | 390 ⚑ | 1       | 4       |
| 0   | `app/game/hack-url.ts`        | 37    | 0       | 1       |
| 0   | `app/game/jump.ts`            | 19    | 0       | 0       |
| 0   | `app/game/outage-desk.ts`     | 22    | 1       | 0       |
| 0   | `app/game/publish.ts`         | 88    | 1       | 0       |
| 0   | `app/game/world-link.ts`      | 22    | 1       | 1       |
| 0   | `app/host/build-in.ts`        | 36    | 2       | 1       |
| 0   | `app/host/frame-systems.ts`   | 476 ⚑ | 2       | 8       |
| 0   | `app/host/host-base.ts`       | 43    | 1       | 1       |
| 0   | `app/host/host-lifecycle.ts`  | 34    | 2       | 1       |
| 0   | `app/host/hunt-rig.ts`        | 126   | 2       | 6       |
| 0   | `app/host/PerfOverlay.svelte` | 84    | 1       | 0       |
| 0   | `app/host/realms.ts`          | 66    | 1       | 2       |
| 1   | `app/game/game.ts`            | 504 ⚑ | 1       | 23      |
| 1   | `app/host/host-parts.ts`      | 56    | 2       | 15      |
| 1   | `app/host/runner.ts`          | 129   | 1       | 4       |
| 1   | `app/host/world-build.ts`     | 79    | 1       | 3       |
| 2   | `app/host/host.ts`            | 669 ⚑ | 1       | 30      |
| 3   | `app/game/loading.ts`         | 34    | 2       | 7       |
| 3   | `app/game/services.ts`        | 130   | 2       | 27      |
| 3   | `app/host/Viewport.svelte`    | 500 ⚑ | 1       | 23      |

## Known tangles

- **Cycle inside this tier:** `app/game/services.ts` ↔ `app/host/Viewport.svelte` ↔ `app/game/loading.ts`. Break it first: decide which side owns the shared thing.
- **Leans up:** `app/game/enter.ts` imports `app/index.ts`, which sits in tier 26 (plan 37). Decide whether the thing moves down or the import goes.
- **Leans up:** `app/game/loading.ts` imports `app/screens/chooser/gpu/gpu.ts`, which sits in tier 26 (plan 37). Decide whether the thing moves down or the import goes.

## What the review looks for

Rules from `AGENTS.md` and `docs/CODEQUALITY.md`, applied to each file in turn:

- One owner for each thing that has stages: a `core/machine` machine of `XState` classes, not flags and timers.
- A class takes one `private readonly props: ClassProps`; no closure props, no function returning an object of functions; a service is a member of an object passed in.
- Reaches other objects only through a narrow typed surface, never the whole parent; changes go over the buses.
- Teardown through `DisposableManager`; no ambient reads (`matchMedia`, `Date.now`, `Math.random`); rules pure and seeded.
- A kind is a class that knows what it does, never a string another file switches on.
- Constants that must agree by hand across files; duplicated logic; dead code; a file over 300 lines and why.
- **Does it import only what is below it?** A file that needs something from a later tier is a leak: move the thing down or cut the import.

## For the 1:1

Each is a decision for the owner before any code moves; record it under its file.

1. For each ⚑ file: split, keep, or leave for a later tier?
2. For each tangle above: which side owns the shared thing?
3. Anything this tier forces on the tiers above it (a rename, a new contract).

## Tasks

- [ ] **Walk the collection** with the owner, level by level, lowest first; record each decision under "For the 1:1".
- [ ] **Fix what was decided**, one file at a time, with its test (a new rule gets its test with it).
- [ ] **Break each tangle** listed above, or record why it stays.
- [ ] **Docs:** update the `docs/features/` doc of each unit touched and the diagram it draws.
- [ ] **Hand over:** write the Review below; say what was not done.

## Verify

- `pnpm vitest --run src/lib/app/game src/lib/app/host`, `pnpm depcruise`, `pnpm check`, then `pnpm verify`.

## Review

Empty until the plan is `reviewing`.
