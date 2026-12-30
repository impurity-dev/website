---
status: todo
priority: 26
summary: Review bottom-up 11 of 26, player: cinema, camera, wrist and body; 25 files, 3282 lines.
needs: [review-up-kit-audio]
---

# Review bottom-up 11 of 26: player: cinema, camera, wrist and body

## Goal

The visitor’s lower parts: the cinema sequencer, camera, the wrist deck, arms and legs.

Owner, 2026-12-28: review bottom up, and start to untangle this: collections of files from the simplest components to the most complex, so each is untangled before what stands on it. The earlier top-down reviews (the god objects: StreetSet, Chase, WorldHost) come last, once everything they stand on has been walked.

This tier is **25 files, 3282 lines, 5 over 300 lines (⚑)**. It may import only earlier tiers (`core/lifecycle`, `core/machine`, `engine/cameras`, `engine/effects`, `engine/math`, `kit/butler`, `kit/menu`). Nothing is changed until the owner has decided each point in "For the 1:1".

## Spec

The collection to review is the table below.

Walk it in the order below: **Lv** is the file's depth among this tier's own imports (0 imports nothing here; a higher level stands on lower ones). **Used by** counts every file in `src/lib` that imports it, **Imports** what it imports. A file with a high Used by is the costly one to change; read it with its co-located `*.test.ts` and `_stories/`.

| Lv  | File                                 | Lines | Used by | Imports |
| --- | ------------------------------------ | ----- | ------- | ------- |
| 0   | `player/body/acts.ts`                | 428 ⚑ | 2       | 2       |
| 0   | `player/body/form.ts`                | 38    | 2       | 2       |
| 0   | `player/body/model.ts`               | 349 ⚑ | 3       | 0       |
| 0   | `player/camera/camera-machine.ts`    | 69    | 1       | 1       |
| 0   | `player/camera/camera-rig.ts`        | 234   | 1       | 3       |
| 0   | `player/cinema/beat.ts`              | 115   | 4       | 1       |
| 0   | `player/wrist/deck.ts`               | 109   | 1       | 1       |
| 0   | `player/wrist/messages.ts`           | 16    | 0       | 0       |
| 0   | `player/wrist/serve.ts`              | 42    | 1       | 1       |
| 0   | `player/wrist/WristScreen.svelte`    | 347 ⚑ | 1       | 3       |
| 1   | `player/body/pose.ts`                | 243   | 3       | 1       |
| 1   | `player/body/presence.ts`            | 108   | 2       | 3       |
| 1   | `player/camera/camera-controller.ts` | 109   | 1       | 2       |
| 1   | `player/cinema/brace.ts`             | 32    | 2       | 2       |
| 1   | `player/cinema/dodges.ts`            | 77    | 1       | 2       |
| 1   | `player/cinema/look.ts`              | 27    | 1       | 2       |
| 1   | `player/wrist/index.ts`              | 12    | 4       | 3       |
| 1   | `player/wrist/ui.ts`                 | 3     | 0       | 1       |
| 2   | `player/body/legs.ts`                | 408 ⚑ | 2       | 4       |
| 2   | `player/camera/world.ts`             | 4     | 2       | 2       |
| 2   | `player/cinema/cinema.ts`            | 70    | 1       | 4       |
| 3   | `player/body/body.ts`                | 428 ⚑ | 1       | 8       |
| 3   | `player/body/index.ts`               | 7     | 2       | 4       |
| 3   | `player/cinema/index.ts`             | 5     | 2       | 2       |
| 4   | `player/body/world.ts`               | 2     | 1       | 1       |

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

- `pnpm vitest --run src/lib/player/body src/lib/player/camera src/lib/player/cinema src/lib/player/wrist`, `pnpm depcruise`, `pnpm check`, then `pnpm verify`.

## Review

Empty until the plan is `reviewing`.
