---
status: todo
priority: 28
summary: Review bottom-up 13 of 26, visit: arcade; 35 files, 5182 lines.
needs: [review-up-visit-small]
---

# Review bottom-up 13 of 26: visit: arcade

## Goal

The arcade chapter, FOUR NINES.

Owner, 2026-12-28: review bottom up, and start to untangle this: collections of files from the simplest components to the most complex, so each is untangled before what stands on it. The earlier top-down reviews (the god objects: StreetSet, Chase, WorldHost) come last, once everything they stand on has been walked.

This tier is **35 files, 5182 lines, 4 over 300 lines (⚑)**. It may import only earlier tiers (`content`, `core/data`, `core/lifecycle`, `core/machine`, `engine/effects`, `engine/math`, `engine/voxels`, `environment`, `kit/audio`, `kit/explore`, `kit/puzzle`, `kit/shell`, `kit/waypoints`). Nothing is changed until the owner has decided each point in "For the 1:1".

## Spec

The collection to review is the table below.

Walk it in the order below: **Lv** is the file's depth among this tier's own imports (0 imports nothing here; a higher level stands on lower ones). **Used by** counts every file in `src/lib` that imports it, **Imports** what it imports. A file with a high Used by is the costly one to change; read it with its co-located `*.test.ts` and `_stories/`.

| Lv  | File                                      | Lines | Used by | Imports |
| --- | ----------------------------------------- | ----- | ------- | ------- |
| 0   | `visit/arcade/cabinets/course.ts`         | 146   | 6       | 0       |
| 0   | `visit/arcade/cabinets/track.ts`          | 262   | 1       | 1       |
| 0   | `visit/arcade/look/arcade-theme.ts`       | 28    | 4       | 0       |
| 0   | `visit/arcade/look/confetti.ts`           | 146   | 1       | 3       |
| 0   | `visit/arcade/messages.ts`                | 12    | 0       | 0       |
| 0   | `visit/arcade/play/facts.ts`              | 44    | 4       | 1       |
| 0   | `visit/arcade/play/hidden.ts`             | 248   | 3       | 1       |
| 0   | `visit/arcade/play/tells.ts`              | 81    | 2       | 0       |
| 0   | `visit/arcade/ui/Pocket.svelte`           | 95    | 1       | 0       |
| 1   | `visit/arcade/look/arcade-signs.ts`       | 63    | 1       | 2       |
| 1   | `visit/arcade/room/room.ts`               | 407 ⚑ | 17      | 5       |
| 2   | `visit/arcade/arcade-sounds.ts`           | 125   | 1       | 2       |
| 2   | `visit/arcade/cabinets/karts.ts`          | 221   | 3       | 5       |
| 2   | `visit/arcade/cabinets/lessons.ts`        | 192   | 3       | 1       |
| 2   | `visit/arcade/look/arcade-build.ts`       | 35    | 5       | 2       |
| 2   | `visit/arcade/look/arcade-screens.ts`     | 123   | 2       | 4       |
| 3   | `visit/arcade/cabinets/scoreboard.ts`     | 159   | 1       | 2       |
| 3   | `visit/arcade/look/arcade-lights.ts`      | 130   | 1       | 6       |
| 3   | `visit/arcade/play/arcade-acts.ts`        | 386 ⚑ | 3       | 4       |
| 3   | `visit/arcade/room/interior-cabinets.ts`  | 229   | 1       | 2       |
| 3   | `visit/arcade/room/interior-props.ts`     | 129   | 1       | 3       |
| 3   | `visit/arcade/room/interior-structure.ts` | 279   | 1       | 4       |
| 3   | `visit/arcade/room/structure.ts`          | 189   | 4       | 3       |
| 4   | `visit/arcade/room/interior-people.ts`    | 70    | 1       | 4       |
| 4   | `visit/arcade/room/place.ts`              | 35    | 2       | 2       |
| 5   | `visit/arcade/room/floor.ts`              | 489 ⚑ | 2       | 11      |
| 5   | `visit/arcade/room/interior.ts`           | 46    | 4       | 7       |
| 6   | `visit/arcade/look/panes.ts`              | 72    | 1       | 4       |
| 6   | `visit/arcade/play/motion.ts`             | 129   | 1       | 4       |
| 6   | `visit/arcade/room/walkways.ts`           | 161   | 1       | 4       |
| 6   | `visit/arcade/ui/Vote.svelte`             | 74    | 1       | 1       |
| 7   | `visit/arcade/index.ts`                   | 13    | 6       | 10      |
| 7   | `visit/arcade/look/arcade-set.ts`         | 357 ⚑ | 1       | 21      |
| 7   | `visit/arcade/ui.ts`                      | 4     | 0       | 2       |
| 8   | `visit/arcade/world.ts`                   | 3     | 1       | 1       |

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

- `pnpm vitest --run src/lib/visit/arcade`, `pnpm depcruise`, `pnpm check`, then `pnpm verify`.

## Review

Empty until the plan is `reviewing`.
