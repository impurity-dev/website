---
status: todo
priority: 34
summary: Review bottom-up 19 of 26, visit/city, part 2 (levels 2–3); 26 files, 4389 lines.
needs: [review-up-city-1]
---

# Review bottom-up 19 of 26: visit/city, part 2 (levels 2–3)

## Goal

The city chapter’s middle files.

Owner, 2026-12-28: review bottom up, and start to untangle this: collections of files from the simplest components to the most complex, so each is untangled before what stands on it. The earlier top-down reviews (the god objects: StreetSet, Chase, WorldHost) come last, once everything they stand on has been walked.

This tier is **26 files, 4389 lines, 3 over 300 lines (⚑)**. It may import only earlier tiers (`content`, `core/data`, `core/lifecycle`, `core/machine`, `engine/effects`, `engine/math`, `engine/scene`, `engine/voxels`, `environment`, `kit/atlas`, `kit/watcher`, `sims/system`, `sims/topology`, `visit/city`). Nothing is changed until the owner has decided each point in "For the 1:1".

## Spec

The collection to review is the table below.

Walk it in the order below: **Lv** is the file's depth among this tier's own imports (0 imports nothing here; a higher level stands on lower ones). **Used by** counts every file in `src/lib` that imports it, **Imports** what it imports. A file with a high Used by is the costly one to change; read it with its co-located `*.test.ts` and `_stories/`.

| Lv  | File                                          | Lines | Used by | Imports |
| --- | --------------------------------------------- | ----- | ------- | ------- |
| 0   | `visit/city/metropolis/build/quay.ts`         | 141   | 1       | 6       |
| 0   | `visit/city/metropolis/life/city-traffic.ts`  | 231   | 5       | 6       |
| 0   | `visit/city/metropolis/life/watch.ts`         | 92    | 1       | 3       |
| 0   | `visit/city/metropolis/skyline/citadel.ts`    | 224   | 5       | 9       |
| 0   | `visit/city/metropolis/wards/bridge-town.ts`  | 116   | 2       | 5       |
| 0   | `visit/city/metropolis/wards/canal-town.ts`   | 127   | 2       | 5       |
| 0   | `visit/city/metropolis/wards/edge-town.ts`    | 91    | 2       | 5       |
| 0   | `visit/city/metropolis/wards/ledger-town.ts`  | 90    | 2       | 5       |
| 0   | `visit/city/metropolis/wards/market-town.ts`  | 116   | 2       | 5       |
| 0   | `visit/city/metropolis/wards/service-town.ts` | 114   | 2       | 5       |
| 0   | `visit/city/metropolis/wards/tower-town.ts`   | 98    | 3       | 5       |
| 0   | `visit/city/metropolis/wards/west-town.ts`    | 57    | 2       | 5       |
| 0   | `visit/city/metropolis/wards/yard-town.ts`    | 105   | 2       | 5       |
| 0   | `visit/city/places/layouts/about.ts`          | 265   | 2       | 8       |
| 0   | `visit/city/places/layouts/archive.ts`        | 526 ⚑ | 2       | 6       |
| 0   | `visit/city/places/layouts/contact.ts`        | 197   | 2       | 5       |
| 0   | `visit/city/places/layouts/projects.ts`       | 309 ⚑ | 2       | 5       |
| 0   | `visit/city/places/layouts/skills.ts`         | 179   | 2       | 8       |
| 1   | `visit/city/metropolis/build/pods.ts`         | 215   | 4       | 6       |
| 1   | `visit/city/metropolis/skyline/rampart.ts`    | 372 ⚑ | 2       | 6       |
| 1   | `visit/city/metropolis/skyline/waterfront.ts` | 231   | 3       | 6       |
| 1   | `visit/city/metropolis/wards/towns.ts`        | 94    | 5       | 11      |
| 1   | `visit/city/metropolis/weather/ocean.ts`      | 194   | 1       | 7       |
| 1   | `visit/city/metropolis/weather/spray.ts`      | 182   | 1       | 4       |
| 1   | `visit/city/places/places-fixture.ts`         | 16    | 0       | 5       |
| 1   | `visit/city/places/world.ts`                  | 7     | 1       | 5       |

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
