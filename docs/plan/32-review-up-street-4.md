---
status: todo
priority: 32
summary: Review bottom-up 17 of 26, visit/street, part 4 (levels 7–12): the owners; 21 files, 3665 lines.
needs: [review-up-street-3]
---

# Review bottom-up 17 of 26: visit/street, part 4 (levels 7–12): the owners

## Goal

The street’s top, including StreetSet and StreetParts that compose it all.

Owner, 2026-12-28: review bottom up, and start to untangle this: collections of files from the simplest components to the most complex, so each is untangled before what stands on it. The earlier top-down reviews (the god objects: StreetSet, Chase, WorldHost) come last, once everything they stand on has been walked.

This tier is **21 files, 3665 lines, 4 over 300 lines (⚑)**. It may import only earlier tiers (`core/data`, `core/lifecycle`, `core/machine`, `engine/cameras`, `engine/effects`, `engine/voxels`, `environment`, `kit/atlas`, `kit/audio`, `kit/waypoints`, `visit/street`). Nothing is changed until the owner has decided each point in "For the 1:1".

## Spec

The collection to review is the table below.

Walk it in the order below: **Lv** is the file's depth among this tier's own imports (0 imports nothing here; a higher level stands on lower ones). **Used by** counts every file in `src/lib` that imports it, **Imports** what it imports. A file with a high Used by is the costly one to change; read it with its co-located `*.test.ts` and `_stories/`.

| Lv  | File                                   | Lines | Used by | Imports |
| --- | -------------------------------------- | ----- | ------- | ------- |
| 0   | `visit/street/buildings/furniture.ts`  | 137   | 1       | 9       |
| 0   | `visit/street/crew/crew-fx.ts`         | 144   | 1       | 5       |
| 0   | `visit/street/fx/pursuer.ts`           | 207   | 2       | 3       |
| 0   | `visit/street/fx/spectacle.ts`         | 148   | 1       | 5       |
| 0   | `visit/street/plunge/rising.ts`        | 80    | 1       | 4       |
| 0   | `visit/street/signage/ads.ts`          | 150   | 2       | 4       |
| 1   | `visit/street/street.ts`               | 99    | 8       | 21      |
| 2   | `visit/street/buildings/stands.ts`     | 429 ⚑ | 6       | 12      |
| 2   | `visit/street/cubes.ts`                | 43    | 3       | 4       |
| 2   | `visit/street/signage/street-lamps.ts` | 69    | 1       | 5       |
| 2   | `visit/street/street-motion.ts`        | 84    | 1       | 8       |
| 2   | `visit/street/ways/ride.ts`            | 50    | 1       | 4       |
| 3   | `visit/street/cubes.worker.ts`         | 6     | 0       | 1       |
| 3   | `visit/street/fx/fight-fx.ts`          | 230   | 1       | 5       |
| 3   | `visit/street/street-parts.ts`         | 452 ⚑ | 1       | 32      |
| 3   | `visit/street/street-people.ts`        | 352 ⚑ | 1       | 15      |
| 3   | `visit/street/street-sounds.ts`        | 93    | 1       | 2       |
| 3   | `visit/street/ways/marks.ts`           | 90    | 1       | 3       |
| 4   | `visit/street/index.ts`                | 95    | 22      | 18      |
| 4   | `visit/street/street-set.ts`           | 703 ⚑ | 1       | 41      |
| 5   | `visit/street/world.ts`                | 4     | 4       | 2       |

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

- `pnpm vitest --run src/lib/visit/street`, `pnpm depcruise`, `pnpm check`, then `pnpm verify`.

## Review

Empty until the plan is `reviewing`.
