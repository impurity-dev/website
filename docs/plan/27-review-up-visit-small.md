---
status: todo
priority: 27
summary: Review bottom-up 12 of 26, visit: breakin, later and blackout; 27 files, 3892 lines.
needs: [review-up-player-parts]
---

# Review bottom-up 12 of 26: visit: breakin, later and blackout

## Goal

The three smallest chapters.

Owner, 2026-12-28: review bottom up, and start to untangle this: collections of files from the simplest components to the most complex, so each is untangled before what stands on it. The earlier top-down reviews (the god objects: StreetSet, Chase, WorldHost) come last, once everything they stand on has been walked.

This tier is **27 files, 3892 lines, 4 over 300 lines (⚑)**. It may import only earlier tiers (`content`, `core/lifecycle`, `core/machine`, `core/runtime`, `engine/cameras`, `engine/effects`, `engine/math`, `engine/scene`, `engine/voxels`, `kit/audio`, `kit/butler`, `kit/rewards`, `kit/waypoints`). Nothing is changed until the owner has decided each point in "For the 1:1".

## Spec

The collection to review is the table below.

Walk it in the order below: **Lv** is the file's depth among this tier's own imports (0 imports nothing here; a higher level stands on lower ones). **Used by** counts every file in `src/lib` that imports it, **Imports** what it imports. A file with a high Used by is the costly one to change; read it with its co-located `*.test.ts` and `_stories/`.

| Lv  | File                                  | Lines | Used by | Imports |
| --- | ------------------------------------- | ----- | ------- | ------- |
| 0   | `visit/blackout/messages.ts`          | 14    | 0       | 0       |
| 0   | `visit/blackout/serve.ts`             | 13    | 1       | 0       |
| 0   | `visit/blackout/ui/City.svelte`       | 106   | 1       | 0       |
| 0   | `visit/blackout/ui/Services.svelte`   | 117   | 1       | 0       |
| 0   | `visit/blackout/waves/wave-spec.ts`   | 62    | 3       | 0       |
| 0   | `visit/breakin/dive.ts`               | 60    | 1       | 1       |
| 0   | `visit/breakin/intrusion.ts`          | 279   | 2       | 2       |
| 0   | `visit/breakin/messages.ts`           | 6     | 0       | 0       |
| 0   | `visit/breakin/typewriter.ts`         | 74    | 1       | 0       |
| 0   | `visit/breakin/ui/BreachChin.svelte`  | 83    | 1       | 2       |
| 0   | `visit/later/shore.ts`                | 97    | 2       | 3       |
| 0   | `visit/later/told.ts`                 | 169   | 2       | 1       |
| 1   | `visit/blackout/waves/wave-poison.ts` | 144   | 1       | 1       |
| 1   | `visit/blackout/waves/wave-split.ts`  | 177   | 1       | 1       |
| 1   | `visit/breakin/index.ts`              | 4     | 2       | 1       |
| 1   | `visit/breakin/ui/Breach.svelte`      | 509 ⚑ | 1       | 5       |
| 1   | `visit/breakin/ui/Dive.svelte`        | 149   | 1       | 2       |
| 1   | `visit/later/approach.ts`             | 189   | 1       | 3       |
| 1   | `visit/later/index.ts`                | 7     | 2       | 2       |
| 1   | `visit/later/safehouse.ts`            | 471 ⚑ | 1       | 9       |
| 2   | `visit/blackout/waves/waves.ts`       | 294   | 3       | 3       |
| 2   | `visit/breakin/ui.ts`                 | 4     | 0       | 2       |
| 2   | `visit/later/world.ts`                | 4     | 3       | 2       |
| 3   | `visit/blackout/blackout-game.ts`     | 370 ⚑ | 2       | 4       |
| 4   | `visit/blackout/index.ts`             | 6     | 5       | 3       |
| 4   | `visit/blackout/ui/Blackout.svelte`   | 481 ⚑ | 1       | 8       |
| 5   | `visit/blackout/ui.ts`                | 3     | 0       | 1       |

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

- `pnpm vitest --run src/lib/visit/blackout src/lib/visit/breakin src/lib/visit/later`, `pnpm depcruise`, `pnpm check`, then `pnpm verify`.

## Review

Empty until the plan is `reviewing`.
