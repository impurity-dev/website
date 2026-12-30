---
status: todo
priority: 33
summary: Review bottom-up 18 of 26, visit/city, part 1 (levels 0–1); 36 files, 3891 lines.
needs: [review-up-street-4]
---

# Review bottom-up 18 of 26: visit/city, part 1 (levels 0–1)

## Goal

The city chapter’s lowest files.

Owner, 2026-12-28: review bottom up, and start to untangle this: collections of files from the simplest components to the most complex, so each is untangled before what stands on it. The earlier top-down reviews (the god objects: StreetSet, Chase, WorldHost) come last, once everything they stand on has been walked.

This tier is **36 files, 3891 lines, 3 over 300 lines (⚑)**. It may import only earlier tiers (`content`, `core/data`, `core/lifecycle`, `core/machine`, `engine/cameras`, `engine/effects`, `engine/scene`, `engine/voxels`, `environment`, `kit/atlas`, `kit/link`, `kit/shell`, `kit/stealth`, `sims/system`, `sims/topology`). Nothing is changed until the owner has decided each point in "For the 1:1".

## Spec

The collection to review is the table below.

Walk it in the order below: **Lv** is the file's depth among this tier's own imports (0 imports nothing here; a higher level stands on lower ones). **Used by** counts every file in `src/lib` that imports it, **Imports** what it imports. A file with a high Used by is the costly one to change; read it with its co-located `*.test.ts` and `_stories/`.

| Lv  | File                                            | Lines | Used by | Imports |
| --- | ----------------------------------------------- | ----- | ------- | ------- |
| 0   | `visit/city/ambush/ambush-beam.ts`              | 28    | 1       | 1       |
| 0   | `visit/city/ambush/messages.ts`                 | 7     | 0       | 0       |
| 0   | `visit/city/ambush/Meter.svelte`                | 94    | 1       | 0       |
| 0   | `visit/city/hub/box.ts`                         | 487 ⚑ | 2       | 1       |
| 0   | `visit/city/hub/chapters.ts`                    | 290   | 2       | 0       |
| 0   | `visit/city/hub/messages.ts`                    | 26    | 0       | 0       |
| 0   | `visit/city/hub/serve.ts`                       | 19    | 1       | 0       |
| 0   | `visit/city/index.ts`                           | 6     | 0       | 0       |
| 0   | `visit/city/metropolis/build/construction.ts`   | 40    | 2       | 1       |
| 0   | `visit/city/metropolis/build/district.ts`       | 109   | 0       | 0       |
| 0   | `visit/city/metropolis/build/door-light.ts`     | 36    | 2       | 0       |
| 0   | `visit/city/metropolis/look/era.ts`             | 20    | 1       | 1       |
| 0   | `visit/city/metropolis/look/exposure.ts`        | 59    | 5       | 1       |
| 0   | `visit/city/metropolis/messages.ts`             | 80    | 0       | 0       |
| 0   | `visit/city/metropolis/nav/plan.ts`             | 166   | 21      | 2       |
| 0   | `visit/city/metropolis/weather/storm.ts`        | 24    | 5       | 0       |
| 0   | `visit/city/places/blocks.ts`                   | 67    | 6       | 1       |
| 0   | `visit/city/places/index.ts`                    | 5     | 1       | 0       |
| 0   | `visit/city/places/messages.ts`                 | 5     | 0       | 0       |
| 0   | `visit/city/places/place-hunt.ts`               | 219   | 1       | 1       |
| 0   | `visit/city/places/place-slots.ts`              | 20    | 2       | 0       |
| 0   | `visit/city/places/ui/PlaceLabels.svelte`       | 177   | 1       | 0       |
| 0   | `visit/city/places/ui/Record.svelte`            | 142   | 1       | 3       |
| 1   | `visit/city/ambush/ui.ts`                       | 3     | 0       | 1       |
| 1   | `visit/city/metropolis/look/city-holograms.ts`  | 37    | 2       | 2       |
| 1   | `visit/city/metropolis/nav/near.ts`             | 31    | 3       | 1       |
| 1   | `visit/city/metropolis/nav/portals.ts`          | 156   | 6       | 4       |
| 1   | `visit/city/metropolis/nav/slots.ts`            | 64    | 2       | 3       |
| 1   | `visit/city/metropolis/skyline/spires.ts`       | 308 ⚑ | 5       | 4       |
| 1   | `visit/city/metropolis/wards/streets.ts`        | 119   | 5       | 2       |
| 1   | `visit/city/metropolis/wards/ward-kit.ts`       | 201   | 10      | 5       |
| 1   | `visit/city/metropolis/weather/rain.ts`         | 149   | 2       | 2       |
| 1   | `visit/city/metropolis/weather/searchlights.ts` | 39    | 2       | 1       |
| 1   | `visit/city/places/material.ts`                 | 101   | 5       | 2       |
| 1   | `visit/city/places/place-realm.ts`              | 553 ⚑ | 5       | 13      |
| 1   | `visit/city/places/ui.ts`                       | 4     | 1       | 2       |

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
