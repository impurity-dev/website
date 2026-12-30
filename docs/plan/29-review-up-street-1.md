---
status: todo
priority: 29
summary: Review bottom-up 14 of 26, visit/street, part 1: its leaves (levels 0–1); 26 files, 3234 lines.
needs: [review-up-visit-arcade]
---

# Review bottom-up 14 of 26: visit/street, part 1: its leaves (levels 0–1)

## Goal

The street’s lowest files: entity, timers, spacing and what only they import.

Owner, 2026-12-28: review bottom up, and start to untangle this: collections of files from the simplest components to the most complex, so each is untangled before what stands on it. The earlier top-down reviews (the god objects: StreetSet, Chase, WorldHost) come last, once everything they stand on has been walked.

This tier is **26 files, 3234 lines, 1 over 300 lines (⚑)**. It may import only earlier tiers (`content`, `core/data`, `engine/math`, `engine/voxels`, `environment`, `kit/atlas`). Nothing is changed until the owner has decided each point in "For the 1:1".

## Spec

The collection to review is the table below.

Walk it in the order below: **Lv** is the file's depth among this tier's own imports (0 imports nothing here; a higher level stands on lower ones). **Used by** counts every file in `src/lib` that imports it, **Imports** what it imports. A file with a high Used by is the costly one to change; read it with its co-located `*.test.ts` and `_stories/`.

| Lv  | File                                    | Lines | Used by | Imports |
| --- | --------------------------------------- | ----- | ------- | ------- |
| 0   | `visit/street/buildings/stall-menus.ts` | 111   | 2       | 1       |
| 0   | `visit/street/entity/spacing.ts`        | 39    | 1       | 0       |
| 0   | `visit/street/entity/timers.ts`         | 58    | 2       | 0       |
| 0   | `visit/street/folk/folk.ts`             | 145   | 2       | 2       |
| 0   | `visit/street/fx/kill.ts`               | 21    | 3       | 0       |
| 0   | `visit/street/fx/whiff.ts`              | 47    | 2       | 0       |
| 0   | `visit/street/layout.ts`                | 195   | 55      | 3       |
| 0   | `visit/street/messages.ts`              | 15    | 0       | 0       |
| 0   | `visit/street/ways/budget.ts`           | 18    | 2       | 0       |
| 0   | `visit/street/ways/chasers.ts`          | 16    | 1       | 0       |
| 1   | `visit/street/buildings/lanes.ts`       | 147   | 7       | 2       |
| 1   | `visit/street/buildings/roofs.ts`       | 264   | 4       | 2       |
| 1   | `visit/street/folk/critters.ts`         | 72    | 1       | 3       |
| 1   | `visit/street/folk/roam.ts`             | 198   | 1       | 1       |
| 1   | `visit/street/fx/lash.ts`               | 29    | 2       | 3       |
| 1   | `visit/street/plunge/duck.ts`           | 28    | 1       | 3       |
| 1   | `visit/street/plunge/encounters.ts`     | 117   | 2       | 1       |
| 1   | `visit/street/plunge/holes.ts`          | 57    | 2       | 3       |
| 1   | `visit/street/plunge/plunge.ts`         | 260   | 6       | 2       |
| 1   | `visit/street/rail/entrance.ts`         | 215   | 6       | 2       |
| 1   | `visit/street/signage/street-neon.ts`   | 43    | 1       | 2       |
| 1   | `visit/street/town/landmarks.ts`        | 229   | 1       | 2       |
| 1   | `visit/street/town/quarter.ts`          | 291   | 6       | 3       |
| 1   | `visit/street/town/sky.ts`              | 105   | 4       | 4       |
| 1   | `visit/street/ways/line.ts`             | 40    | 8       | 1       |
| 1   | `visit/street/ways/train.ts`            | 474 ⚑ | 14      | 2       |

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
