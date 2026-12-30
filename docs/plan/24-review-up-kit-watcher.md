---
status: todo
priority: 24
summary: Review bottom-up 9 of 26, kit: the watcher; 26 files, 2671 lines.
needs: [review-up-resume]
---

# Review bottom-up 9 of 26: kit: the watcher

## Goal

The Watcher: its hunt rules, flock and eye, HUD and overlay.

Owner, 2026-12-28: review bottom up, and start to untangle this: collections of files from the simplest components to the most complex, so each is untangled before what stands on it. The earlier top-down reviews (the god objects: StreetSet, Chase, WorldHost) come last, once everything they stand on has been walked.

This tier is **26 files, 2671 lines, 2 over 300 lines (⚑)**. It may import only earlier tiers (`content`, `core/data`, `core/lifecycle`, `core/machine`, `core/runtime`, `engine/effects`, `engine/math`, `engine/scene`, `engine/voxels`, `kit/face`, `kit/identity`). Nothing is changed until the owner has decided each point in "For the 1:1".

## Spec

The collection to review is the table below.

Walk it in the order below: **Lv** is the file's depth among this tier's own imports (0 imports nothing here; a higher level stands on lower ones). **Used by** counts every file in `src/lib` that imports it, **Imports** what it imports. A file with a high Used by is the costly one to change; read it with its co-located `*.test.ts` and `_stories/`.

| Lv  | File                                   | Lines | Used by | Imports |
| --- | -------------------------------------- | ----- | ------- | ------- |
| 0   | `kit/watcher/body/eye-mood.ts`         | 52    | 2       | 0       |
| 0   | `kit/watcher/body/flight.ts`           | 70    | 1       | 3       |
| 0   | `kit/watcher/body/horror.ts`           | 55    | 1       | 0       |
| 0   | `kit/watcher/body/voice.ts`            | 55    | 2       | 0       |
| 0   | `kit/watcher/hunt/decode.ts`           | 8     | 1       | 0       |
| 0   | `kit/watcher/hunt/hunt-level.ts`       | 9     | 2       | 0       |
| 0   | `kit/watcher/hunt/outages.ts`          | 39    | 3       | 0       |
| 0   | `kit/watcher/hunt/rules.ts`            | 65    | 5       | 0       |
| 0   | `kit/watcher/hunt/trial.ts`            | 93    | 1       | 1       |
| 0   | `kit/watcher/messages.ts`              | 39    | 0       | 0       |
| 0   | `kit/watcher/serve.ts`                 | 21    | 1       | 0       |
| 0   | `kit/watcher/store.ts`                 | 6     | 3       | 1       |
| 0   | `kit/watcher/ui/HudFigure.svelte`      | 264   | 1       | 2       |
| 0   | `kit/watcher/watcher-repository.ts`    | 18    | 2       | 1       |
| 1   | `kit/watcher/body/drone-fleet.ts`      | 20    | 2       | 2       |
| 1   | `kit/watcher/body/eye.ts`              | 193   | 2       | 6       |
| 1   | `kit/watcher/ui/Challenge.svelte`      | 137   | 1       | 2       |
| 1   | `kit/watcher/ui/status.ts`             | 56    | 2       | 1       |
| 1   | `kit/watcher/ui/WatcherOverlay.svelte` | 155   | 1       | 2       |
| 1   | `kit/watcher/watcher-services.ts`      | 16    | 1       | 3       |
| 1   | `kit/watcher/watcher.ts`               | 611 ⚑ | 1       | 6       |
| 2   | `kit/watcher/body/flock.ts`            | 272   | 1       | 11      |
| 2   | `kit/watcher/index.ts`                 | 16    | 10      | 12      |
| 2   | `kit/watcher/ui/Hud.svelte`            | 392 ⚑ | 1       | 6       |
| 3   | `kit/watcher/ui.ts`                    | 5     | 1       | 3       |
| 3   | `kit/watcher/world.ts`                 | 4     | 2       | 2       |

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

- `pnpm vitest --run src/lib/kit/watcher`, `pnpm depcruise`, `pnpm check`, then `pnpm verify`.

## Review

Empty until the plan is `reviewing`.
