---
status: todo
priority: 36
summary: Review bottom-up 21 of 26, visit: story; 24 files, 4544 lines.
needs: [review-up-city-3]
---

# Review bottom-up 21 of 26: visit: story

## Goal

The opening’s machine, script, transmissions and the chase that plays street and arcade.

Owner, 2026-12-28: review bottom up, and start to untangle this: collections of files from the simplest components to the most complex, so each is untangled before what stands on it. The earlier top-down reviews (the god objects: StreetSet, Chase, WorldHost) come last, once everything they stand on has been walked.

This tier is **24 files, 4544 lines, 5 over 300 lines (⚑)**. It may import only earlier tiers (`content`, `core/data`, `core/lifecycle`, `core/machine`, `kit/butler`, `kit/explore`, `kit/face`, `kit/shell`, `kit/stealth`, `kit/watcher`, `visit/arcade`, `visit/street`). Nothing is changed until the owner has decided each point in "For the 1:1".

## Spec

The collection to review is the table below.

Walk it in the order below: **Lv** is the file's depth among this tier's own imports (0 imports nothing here; a higher level stands on lower ones). **Used by** counts every file in `src/lib` that imports it, **Imports** what it imports. A file with a high Used by is the costly one to change; read it with its co-located `*.test.ts` and `_stories/`.

| Lv  | File                                 | Lines | Used by | Imports |
| --- | ------------------------------------ | ----- | ------- | ------- |
| 0   | `visit/story/chase/chase-fight.ts`   | 217   | 1       | 2       |
| 0   | `visit/story/chase/chase-lines.ts`   | 167   | 1       | 0       |
| 0   | `visit/story/chase/chase-mouth.ts`   | 193   | 1       | 2       |
| 0   | `visit/story/chase/dodge.ts`         | 129   | 1       | 1       |
| 0   | `visit/story/chase/shot.ts`          | 174   | 1       | 1       |
| 0   | `visit/story/direct.ts`              | 65    | 1       | 3       |
| 0   | `visit/story/messages.ts`            | 68    | 0       | 0       |
| 0   | `visit/story/script/lines.ts`        | 160   | 2       | 1       |
| 0   | `visit/story/script/nodes.ts`        | 53    | 1       | 1       |
| 0   | `visit/story/script/transmission.ts` | 323 ⚑ | 2       | 2       |
| 0   | `visit/story/serve.ts`               | 14    | 1       | 0       |
| 0   | `visit/story/story-types.ts`         | 155   | 1       | 0       |
| 1   | `visit/story/chase/chase-hurls.ts`   | 103   | 1       | 2       |
| 1   | `visit/story/script/story-script.ts` | 483 ⚑ | 7       | 3       |
| 2   | `visit/story/chase/story-chase.ts`   | 643 ⚑ | 1       | 7       |
| 2   | `visit/story/script/emotions.ts`     | 89    | 2       | 1       |
| 2   | `visit/story/script/tips.ts`         | 102   | 1       | 3       |
| 2   | `visit/story/story-machine.ts`       | 80    | 1       | 3       |
| 3   | `visit/story/offers.ts`              | 32    | 1       | 4       |
| 3   | `visit/story/story.ts`               | 668 ⚑ | 2       | 15      |
| 3   | `visit/story/ui/Call.svelte`         | 380 ⚑ | 1       | 5       |
| 4   | `visit/story/index.ts`               | 10    | 8       | 5       |
| 4   | `visit/story/ui/Comms.svelte`        | 233   | 1       | 6       |
| 5   | `visit/story/ui.ts`                  | 3     | 0       | 1       |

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

- `pnpm vitest --run src/lib/visit/story`, `pnpm depcruise`, `pnpm check`, then `pnpm verify`.

## Review

Empty until the plan is `reviewing`.
