---
status: todo
priority: 18
summary: Review bottom-up 3 of 26, environment (control, base, compound, complex); 38 files, 1946 lines.
needs: [review-up-engine-voxels-scene]
---

# Review bottom-up 3 of 26: environment (control, base, compound, complex)

## Goal

The reusable objects for what a place is made of, driven through generic contracts.

Owner, 2026-12-28: review bottom up, and start to untangle this: collections of files from the simplest components to the most complex, so each is untangled before what stands on it. The earlier top-down reviews (the god objects: StreetSet, Chase, WorldHost) come last, once everything they stand on has been walked.

This tier is **38 files, 1946 lines**. It may import only earlier tiers (`core/data`, `core/runtime`, `engine/voxels`). Nothing is changed until the owner has decided each point in "For the 1:1".

## Spec

The collection to review is the table below.

Walk it in the order below: **Lv** is the file's depth among this tier's own imports (0 imports nothing here; a higher level stands on lower ones). **Used by** counts every file in `src/lib` that imports it, **Imports** what it imports. A file with a high Used by is the costly one to change; read it with its co-located `*.test.ts` and `_stories/`.

| Lv  | File                                               | Lines | Used by | Imports |
| --- | -------------------------------------------------- | ----- | ------- | ------- |
| 0   | `environment/base/structure/wall-line.ts`          | 29    | 2       | 1       |
| 0   | `environment/control/contracts.ts`                 | 43    | 0       | 0       |
| 0   | `environment/control/dials.ts`                     | 59    | 3       | 1       |
| 0   | `environment/control/transform.ts`                 | 15    | 34      | 0       |
| 1   | `environment/base/lights/lamp.ts`                  | 68    | 1       | 2       |
| 1   | `environment/base/props/antenna.ts`                | 34    | 2       | 3       |
| 1   | `environment/base/props/dish.ts`                   | 34    | 2       | 3       |
| 1   | `environment/base/props/paper-lantern.ts`          | 36    | 2       | 2       |
| 1   | `environment/base/props/planter.ts`                | 32    | 2       | 3       |
| 1   | `environment/base/props/water-tank.ts`             | 44    | 2       | 3       |
| 1   | `environment/base/props/wire.ts`                   | 40    | 2       | 2       |
| 1   | `environment/base/signs/hologram-sheet.ts`         | 45    | 1       | 1       |
| 1   | `environment/base/signs/neon-panel.ts`             | 90    | 1       | 2       |
| 1   | `environment/base/structure/air-conditioner.ts`    | 38    | 2       | 3       |
| 1   | `environment/base/structure/balcony.ts`            | 42    | 2       | 3       |
| 1   | `environment/base/structure/bracket.ts`            | 33    | 1       | 3       |
| 1   | `environment/base/structure/drainpipe.ts`          | 34    | 2       | 3       |
| 1   | `environment/base/structure/fire-escape.ts`        | 48    | 2       | 3       |
| 1   | `environment/base/structure/ledge.ts`              | 42    | 2       | 3       |
| 1   | `environment/base/structure/neon-trim.ts`          | 38    | 2       | 3       |
| 1   | `environment/base/structure/parapet.ts`            | 39    | 2       | 3       |
| 1   | `environment/base/structure/side-windows.ts`       | 43    | 2       | 3       |
| 1   | `environment/base/structure/wall.ts`               | 37    | 2       | 2       |
| 1   | `environment/base/structure/window-bays.ts`        | 98    | 2       | 4       |
| 1   | `environment/base/surface/pavement.ts`             | 41    | 1       | 3       |
| 1   | `environment/base/surface/road.ts`                 | 44    | 1       | 3       |
| 1   | `environment/complex/alley/alley.ts`               | 61    | 1       | 3       |
| 1   | `environment/complex/district/surroundings.ts`     | 85    | 1       | 2       |
| 1   | `environment/compound/lamp-post/lamp-post.ts`      | 46    | 3       | 3       |
| 1   | `environment/compound/stall/stall.ts`              | 66    | 1       | 3       |
| 1   | `environment/compound/storefront/storefront.ts`    | 56    | 2       | 3       |
| 1   | `environment/compound/vending/vending-machine.ts`  | 35    | 1       | 3       |
| 2   | `environment/complex/plaza/plaza.ts`               | 61    | 1       | 4       |
| 2   | `environment/compound/furniture/lantern-string.ts` | 51    | 1       | 3       |
| 2   | `environment/compound/rooftop/rooftop.ts`          | 64    | 2       | 5       |
| 3   | `environment/complex/building/building.ts`         | 178   | 2       | 18      |
| 4   | `environment/complex/building/row.ts`              | 53    | 1       | 4       |
| 5   | `environment/index.ts`                             | 44    | 21      | 36      |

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

- `pnpm vitest --run src/lib/environment/base src/lib/environment/control src/lib/environment/complex src/lib/environment/compound src/lib/environment`, `pnpm depcruise`, `pnpm check`, then `pnpm verify`.

## Review

Empty until the plan is `reviewing`.
