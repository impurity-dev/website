---
status: todo
priority: 39
summary: Review bottom-up 24 of 26, app: stage, audio and admin; 15 files, 2464 lines.
needs: [review-up-app-visor]
---

# Review bottom-up 24 of 26: app: stage, audio and admin

## Goal

The app’s stage machine, audio director and the admin State map.

Owner, 2026-12-28: review bottom up, and start to untangle this: collections of files from the simplest components to the most complex, so each is untangled before what stands on it. The earlier top-down reviews (the god objects: StreetSet, Chase, WorldHost) come last, once everything they stand on has been walked.

This tier is **15 files, 2464 lines, 2 over 300 lines (⚑)**. It may import only earlier tiers (`app/host`, `content`, `core/data`, `core/lifecycle`, `core/machine`, `engine/scene`, `kit/audio`, `kit/face`, `kit/identity`, `kit/shell`, `kit/waypoints`, `player/body`, `visit/arcade`, `visit/blackout`, `visit/breakin`, `visit/city`, `visit/story`, `visit/street`). Nothing is changed until the owner has decided each point in "For the 1:1".

## Spec

The collection to review is the table below.

Walk it in the order below: **Lv** is the file's depth among this tier's own imports (0 imports nothing here; a higher level stands on lower ones). **Used by** counts every file in `src/lib` that imports it, **Imports** what it imports. A file with a high Used by is the costly one to change; read it with its co-located `*.test.ts` and `_stories/`.

| Lv  | File                          | Lines | Used by | Imports |
| --- | ----------------------------- | ----- | ------- | ------- |
| 0   | `app/admin/admin-parts.ts`    | 59    | 1       | 8       |
| 0   | `app/admin/destinations.ts`   | 216   | 2       | 8       |
| 0   | `app/admin/graph.ts`          | 108   | 2       | 1       |
| 0   | `app/admin/tree.ts`           | 140   | 1       | 2       |
| 0   | `app/audio/atmosphere.ts`     | 228   | 4       | 2       |
| 0   | `app/audio/locale.ts`         | 67    | 1       | 2       |
| 0   | `app/stage/app-machine.ts`    | 214   | 1       | 2       |
| 0   | `app/stage/messages.ts`       | 101   | 2       | 1       |
| 0   | `app/stage/stage-machine.ts`  | 155   | 1       | 1       |
| 0   | `app/stage/stages.ts`         | 45    | 0       | 0       |
| 1   | `app/admin/admin-live.ts`     | 59    | 1       | 2       |
| 1   | `app/admin/journey.ts`        | 93    | 1       | 2       |
| 1   | `app/audio/audio-director.ts` | 196   | 3       | 5       |
| 2   | `app/admin/AdminMap.svelte`   | 455 ⚑ | 0       | 5       |
| 2   | `app/audio/sound.ts`          | 328 ⚑ | 0       | 7       |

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

- `pnpm vitest --run src/lib/app/admin src/lib/app/audio src/lib/app/stage`, `pnpm depcruise`, `pnpm check`, then `pnpm verify`.

## Review

Empty until the plan is `reviewing`.
