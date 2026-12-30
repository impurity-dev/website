---
status: todo
priority: 35
summary: Review bottom-up 20 of 26, visit/city, part 3 (levels 4–10): the owners; 22 files, 4135 lines.
needs: [review-up-city-2]
---

# Review bottom-up 20 of 26: visit/city, part 3 (levels 4–10): the owners

## Goal

The city chapter’s top: metropolis, hub and the realm that composes places.

Owner, 2026-12-28: review bottom up, and start to untangle this: collections of files from the simplest components to the most complex, so each is untangled before what stands on it. The earlier top-down reviews (the god objects: StreetSet, Chase, WorldHost) come last, once everything they stand on has been walked.

This tier is **22 files, 4135 lines, 6 over 300 lines (⚑)**. It may import only earlier tiers (`content`, `core/data`, `core/lifecycle`, `core/machine`, `core/runtime`, `engine/cameras`, `engine/effects`, `engine/math`, `engine/scene`, `engine/voxels`, `kit/puzzle`, `kit/stealth`, `kit/watcher`, `kit/waypoints`, `sims/system`, `sims/topology`, `visit/city`, `visit/later`). Nothing is changed until the owner has decided each point in "For the 1:1".

## Spec

The collection to review is the table below.

Walk it in the order below: **Lv** is the file's depth among this tier's own imports (0 imports nothing here; a higher level stands on lower ones). **Used by** counts every file in `src/lib` that imports it, **Imports** what it imports. A file with a high Used by is the costly one to change; read it with its co-located `*.test.ts` and `_stories/`.

| Lv  | File                                            | Lines | Used by | Imports |
| --- | ----------------------------------------------- | ----- | ------- | ------- |
| 0   | `visit/city/metropolis/build/circuits.ts`       | 218   | 1       | 5       |
| 0   | `visit/city/metropolis/look/city-atmosphere.ts` | 106   | 2       | 4       |
| 0   | `visit/city/metropolis/nav/nav.ts`              | 560 ⚑ | 11      | 19      |
| 1   | `visit/city/metropolis/build/scenery.ts`        | 44    | 4       | 4       |
| 1   | `visit/city/metropolis/build/terrain.ts`        | 188   | 4       | 5       |
| 1   | `visit/city/metropolis/life/avatar.ts`          | 26    | 1       | 3       |
| 1   | `visit/city/metropolis/life/cityrig.ts`         | 101   | 2       | 7       |
| 1   | `visit/city/metropolis/life/intro.ts`           | 170   | 1       | 4       |
| 1   | `visit/city/metropolis/nav/markers.ts`          | 94    | 1       | 7       |
| 1   | `visit/city/metropolis/serve.ts`                | 154   | 1       | 4       |
| 2   | `visit/city/metropolis/build/city-parts.ts`     | 387 ⚑ | 1       | 34      |
| 2   | `visit/city/metropolis/build/city-systems.ts`   | 349 ⚑ | 1       | 13      |
| 2   | `visit/city/metropolis/build/scenery.worker.ts` | 6     | 0       | 1       |
| 2   | `visit/city/metropolis/index.ts`                | 15    | 11      | 9       |
| 3   | `visit/city/ambush/zones.ts`                    | 83    | 1       | 1       |
| 3   | `visit/city/hub/hub.ts`                         | 521 ⚑ | 1       | 8       |
| 3   | `visit/city/metropolis/metropolis.ts`           | 609 ⚑ | 1       | 43      |
| 4   | `visit/city/ambush/ambush.ts`                   | 423 ⚑ | 2       | 6       |
| 4   | `visit/city/hub/index.ts`                       | 7     | 6       | 4       |
| 4   | `visit/city/metropolis/world.ts`                | 5     | 3       | 2       |
| 5   | `visit/city/ambush/ambush-direct.ts`            | 63    | 1       | 2       |
| 6   | `visit/city/ambush/index.ts`                    | 6     | 4       | 3       |

## Known tangles

- None found by the import graph (checked 2026-12-28). Read for the tangles the graph cannot see: shared mutable state, a string kind switched on elsewhere, timers that must agree by hand.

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

- `pnpm vitest --run src/lib/visit/city`, `pnpm depcruise`, `pnpm check`, then `pnpm verify`.

## Review

Empty until the plan is `reviewing`.
