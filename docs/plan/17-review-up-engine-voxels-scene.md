---
status: todo
priority: 17
summary: Review bottom-up 2 of 26, engine voxels and scene; 26 files, 4557 lines.
needs: [review-up-core-engine-base]
---

# Review bottom-up 2 of 26: engine voxels and scene

## Goal

The voxel lattice, figures and the Babylon scene: the biggest shared 3D, which knows no game part.

Owner, 2026-12-28: review bottom up, and start to untangle this: collections of files from the simplest components to the most complex, so each is untangled before what stands on it. The earlier top-down reviews (the god objects: StreetSet, Chase, WorldHost) come last, once everything they stand on has been walked.

This tier is **26 files, 4557 lines, 4 over 300 lines (⚑)**. It may import only earlier tiers (`content`, `core/data`, `core/lifecycle`, `engine/cameras`, `engine/effects`, `engine/math`). Nothing is changed until the owner has decided each point in "For the 1:1".

## Spec

The collection to review is the table below.

Walk it in the order below: **Lv** is the file's depth among this tier's own imports (0 imports nothing here; a higher level stands on lower ones). **Used by** counts every file in `src/lib` that imports it, **Imports** what it imports. A file with a high Used by is the costly one to change; read it with its co-located `*.test.ts` and `_stories/`.

| Lv  | File                                       | Lines | Used by | Imports |
| --- | ------------------------------------------ | ----- | ------- | ------- |
| 0   | `engine/scene/pointer.ts`                  | 58    | 1       | 1       |
| 0   | `engine/scene/portal.ts`                   | 93    | 1       | 1       |
| 0   | `engine/scene/renderer.ts`                 | 272   | 2       | 2       |
| 0   | `engine/scene/sdf.ts`                      | 555 ⚑ | 1       | 0       |
| 0   | `engine/scene/skyline.ts`                  | 62    | 1       | 0       |
| 0   | `engine/scene/wipe.ts`                     | 90    | 1       | 0       |
| 0   | `engine/voxels/block.ts`                   | 41    | 4       | 0       |
| 0   | `engine/voxels/facade.ts`                  | 103   | 43      | 0       |
| 0   | `engine/voxels/figures/maw.ts`             | 184   | 3       | 1       |
| 0   | `engine/voxels/font.ts`                    | 92    | 2       | 1       |
| 0   | `engine/voxels/lattice/factory.ts`         | 28    | 2       | 1       |
| 0   | `engine/voxels/lattice/lattice.ts`         | 314 ⚑ | 22      | 0       |
| 0   | `engine/voxels/town.ts`                    | 222   | 86      | 0       |
| 1   | `engine/voxels/figures/figure-voxels.ts`   | 108   | 2       | 1       |
| 1   | `engine/voxels/figures/person.ts`          | 281   | 11      | 1       |
| 1   | `engine/voxels/lattice/lattice-skin.ts`    | 324 ⚑ | 9       | 6       |
| 1   | `engine/voxels/lattice/latticed.ts`        | 104   | 2       | 3       |
| 1   | `engine/voxels/shapes.ts`                  | 202   | 22      | 2       |
| 1   | `engine/voxels/wormhole-cells.ts`          | 112   | 1       | 2       |
| 2   | `engine/scene/framing.ts`                  | 102   | 7       | 2       |
| 2   | `engine/scene/realm.ts`                    | 349 ⚑ | 8       | 1       |
| 2   | `engine/scene/transition.ts`               | 251   | 6       | 2       |
| 2   | `engine/scene/wormhole.ts`                 | 148   | 1       | 3       |
| 2   | `engine/voxels/figures/jointed-figures.ts` | 213   | 3       | 3       |
| 2   | `engine/voxels/figures/movers.ts`          | 158   | 3       | 2       |
| 2   | `engine/voxels/lattice/place-skin.ts`      | 91    | 2       | 3       |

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

- `pnpm vitest --run src/lib/engine/scene src/lib/engine/voxels`, `pnpm depcruise`, `pnpm check`, then `pnpm verify`.

## Review

Empty until the plan is `reviewing`.
