---
status: todo
priority: 38
summary: Review bottom-up 23 of 26, app: the visor, arrival and first walk; 22 files, 4052 lines.
needs: [review-up-player-head-feet]
---

# Review bottom-up 23 of 26: app: the visor, arrival and first walk

## Goal

The HUD, visor, arrival intro and first walk that the host draws.

Owner, 2026-12-28: review bottom up, and start to untangle this: collections of files from the simplest components to the most complex, so each is untangled before what stands on it. The earlier top-down reviews (the god objects: StreetSet, Chase, WorldHost) come last, once everything they stand on has been walked.

This tier is **22 files, 4052 lines, 5 over 300 lines (⚑)**. It may import only earlier tiers (`content`, `core/lifecycle`, `engine/cameras`, `engine/effects`, `engine/scene`, `kit/alert`, `player/head`, `visit/city`, `visit/story`, `visit/street`). Nothing is changed until the owner has decided each point in "For the 1:1".

## Spec

The collection to review is the table below.

Walk it in the order below: **Lv** is the file's depth among this tier's own imports (0 imports nothing here; a higher level stands on lower ones). **Used by** counts every file in `src/lib` that imports it, **Imports** what it imports. A file with a high Used by is the costly one to change; read it with its co-located `*.test.ts` and `_stories/`.

| Lv  | File                                           | Lines | Used by | Imports |
| --- | ---------------------------------------------- | ----- | ------- | ------- |
| 0   | `app/host/arrival/arrival-era.ts`              | 15    | 1       | 1       |
| 0   | `app/host/arrival/arrival-intro.ts`            | 130   | 2       | 2       |
| 0   | `app/host/arrival/arrival-warp.ts`             | 244   | 2       | 5       |
| 0   | `app/host/visor/alert/visor-alerts.ts`         | 60    | 1       | 1       |
| 0   | `app/host/visor/alert/visor-log.ts`            | 46    | 2       | 0       |
| 0   | `app/host/visor/alert/VisorWarning.svelte`     | 177   | 1       | 0       |
| 0   | `app/host/visor/danger.ts`                     | 29    | 3       | 0       |
| 0   | `app/host/visor/frame/VisorFrame.svelte`       | 173   | 1       | 0       |
| 0   | `app/host/visor/frame/VisorInstruments.svelte` | 308 ⚑ | 1       | 0       |
| 0   | `app/host/visor/gauge.ts`                      | 60    | 3       | 0       |
| 0   | `app/host/visor/hud.ts`                        | 389 ⚑ | 3       | 3       |
| 0   | `app/host/visor/lockon/VisorCrosshair.svelte`  | 86    | 1       | 0       |
| 0   | `app/host/visor/VisorAims.svelte`              | 151   | 1       | 0       |
| 0   | `app/host/visor/VisorShots.svelte`             | 176   | 1       | 1       |
| 0   | `app/host/visor/VisorTags.svelte`              | 58    | 1       | 0       |
| 0   | `app/host/visor/VisorThreats.svelte`           | 108   | 1       | 0       |
| 0   | `app/host/walk/first-walk.ts`                  | 140   | 1       | 2       |
| 1   | `app/host/visor/lockon/VisorLockOn.svelte`     | 506 ⚑ | 2       | 1       |
| 1   | `app/host/visor/VisorCentre.svelte`            | 380 ⚑ | 1       | 2       |
| 2   | `app/host/visor/alert/VisorAlerts.svelte`      | 189   | 1       | 2       |
| 2   | `app/host/visor/VisorLock.svelte`              | 123   | 1       | 1       |
| 3   | `app/host/visor/Visor.svelte`                  | 504 ⚑ | 1       | 11      |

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

- `pnpm vitest --run src/lib/app/host`, `pnpm depcruise`, `pnpm check`, then `pnpm verify`.

## Review

Empty until the plan is `reviewing`.
