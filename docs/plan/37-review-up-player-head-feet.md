---
status: todo
priority: 37
summary: Review bottom-up 22 of 26, player: head, feet and the Player; 18 files, 2121 lines.
needs: [review-up-story]
---

# Review bottom-up 22 of 26: player: head, feet and the Player

## Goal

The head and feet (they import each other) and `Player`, which composes every part.

Owner, 2026-12-28: review bottom up, and start to untangle this: collections of files from the simplest components to the most complex, so each is untangled before what stands on it. The earlier top-down reviews (the god objects: StreetSet, Chase, WorldHost) come last, once everything they stand on has been walked.

This tier is **18 files, 2121 lines, 2 over 300 lines (⚑)**. It may import only earlier tiers (`core/lifecycle`, `core/machine`, `engine/cameras`, `engine/scene`, `engine/voxels`, `kit/waypoints`, `player/body`, `player/camera`, `player/cinema`, `visit/arcade`, `visit/later`, `visit/street`). Nothing is changed until the owner has decided each point in "For the 1:1".

## Spec

The collection to review is the table below.

Walk it in the order below: **Lv** is the file's depth among this tier's own imports (0 imports nothing here; a higher level stands on lower ones). **Used by** counts every file in `src/lib` that imports it, **Imports** what it imports. A file with a high Used by is the costly one to change; read it with its co-located `*.test.ts` and `_stories/`.

| Lv  | File                                  | Lines | Used by | Imports |
| --- | ------------------------------------- | ----- | ------- | ------- |
| 0   | `player/feet/arcade-ground.ts`        | 65    | 2       | 5       |
| 0   | `player/feet/chase.ts`                | 73    | 1       | 0       |
| 0   | `player/head/lens.ts`                 | 39    | 1       | 0       |
| 0   | `player/head/cues.ts`                 | 120   | 1       | 1       |
| 0   | `player/head/easing.ts`               | 168   | 3       | 1       |
| 0   | `player/head/gesture.ts`              | 219   | 1       | 3       |
| 0   | `player/head/glance.ts`               | 36    | 1       | 0       |
| 0   | `player/head/locator.ts`              | 28    | 1       | 1       |
| 0   | `player/index.ts`                     | 2     | 0       | 0       |
| 0   | `player/messages.ts`                  | 8     | 0       | 0       |
| 1   | `player/head/head-look.ts`            | 104   | 1       | 4       |
| 2   | `player/feet/character-controller.ts` | 710 ⚑ | 1       | 11      |
| 2   | `player/feet/index.ts`                | 5     | 4       | 3       |
| 2   | `player/head/index.ts`                | 9     | 5       | 5       |
| 2   | `player/head/parallax.ts`             | 119   | 1       | 3       |
| 3   | `player/parts.ts`                     | 18    | 2       | 4       |
| 4   | `player/player.ts`                    | 394 ⚑ | 1       | 10      |
| 5   | `player/world.ts`                     | 4     | 2       | 2       |

## Known tangles

- **Cycle inside this tier:** `player/feet/character-controller.ts` ↔ `player/feet/index.ts` ↔ `player/head/parallax.ts` ↔ `player/head/index.ts`. Break it first: decide which side owns the shared thing.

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

- `pnpm vitest --run src/lib/player/feet src/lib/player/head src/lib/player`, `pnpm depcruise`, `pnpm check`, then `pnpm verify`.

## Review

Empty until the plan is `reviewing`.
