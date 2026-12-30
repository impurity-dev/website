---
status: todo
priority: 21
summary: Review bottom-up 6 of 26, kit: the small units; 52 files, 3756 lines.
needs: [review-up-sims-top]
---

# Review bottom-up 6 of 26: kit: the small units

## Goal

link, alert, atlas, menu, butler, rewards, hexfield, puzzle, stealth, explore, waypoints, identity: game parts that import only core.

Owner, 2026-12-28: review bottom up, and start to untangle this: collections of files from the simplest components to the most complex, so each is untangled before what stands on it. The earlier top-down reviews (the god objects: StreetSet, Chase, WorldHost) come last, once everything they stand on has been walked.

This tier is **52 files, 3756 lines, 3 over 300 lines (⚑)**. It may import only earlier tiers (`content`, `core/data`, `core/lifecycle`, `core/machine`, `core/runtime`). Nothing is changed until the owner has decided each point in "For the 1:1".

## Spec

The collection to review is the table below.

Walk it in the order below: **Lv** is the file's depth among this tier's own imports (0 imports nothing here; a higher level stands on lower ones). **Used by** counts every file in `src/lib` that imports it, **Imports** what it imports. A file with a high Used by is the costly one to change; read it with its co-located `*.test.ts` and `_stories/`.

| Lv  | File                                  | Lines | Used by | Imports |
| --- | ------------------------------------- | ----- | ------- | ------- |
| 0   | `kit/alert/messages.ts`               | 18    | 0       | 0       |
| 0   | `kit/alert/seconds.ts`                | 5     | 1       | 0       |
| 0   | `kit/atlas/index.ts`                  | 60    | 5       | 0       |
| 0   | `kit/butler/ButlerIcon.svelte`        | 84    | 1       | 0       |
| 0   | `kit/butler/index.ts`                 | 17    | 5       | 0       |
| 0   | `kit/explore/explore-place.ts`        | 379 ⚑ | 2       | 0       |
| 0   | `kit/hexfield/ripples.ts`             | 221   | 4       | 1       |
| 0   | `kit/identity/alias.ts`               | 14    | 2       | 0       |
| 0   | `kit/identity/delay.ts`               | 22    | 1       | 1       |
| 0   | `kit/identity/identity-sounds.ts`     | 6     | 1       | 0       |
| 0   | `kit/identity/messages.ts`            | 10    | 0       | 0       |
| 0   | `kit/identity/phases.ts`              | 36    | 2       | 1       |
| 0   | `kit/identity/portrait.ts`            | 130   | 2       | 0       |
| 0   | `kit/link/external.ts`                | 16    | 1       | 0       |
| 0   | `kit/menu/index.ts`                   | 3     | 0       | 0       |
| 0   | `kit/menu/items.ts`                   | 9     | 0       | 0       |
| 0   | `kit/menu/MenuItems.svelte`           | 55    | 1       | 0       |
| 0   | `kit/puzzle/puzzle.ts`                | 122   | 1       | 2       |
| 0   | `kit/rewards/inventory-repository.ts` | 19    | 2       | 1       |
| 0   | `kit/rewards/messages.ts`             | 23    | 0       | 0       |
| 0   | `kit/rewards/rewards.ts`              | 81    | 5       | 1       |
| 0   | `kit/stealth/sweep.ts`                | 157   | 1       | 2       |
| 0   | `kit/waypoints/waypoint-legs.ts`      | 126   | 4       | 0       |
| 1   | `kit/alert/index.ts`                  | 4     | 1       | 1       |
| 1   | `kit/butler/ui.ts`                    | 3     | 3       | 1       |
| 1   | `kit/explore/explorer.ts`             | 125   | 1       | 3       |
| 1   | `kit/hexfield/draw.ts`                | 61    | 2       | 1       |
| 1   | `kit/hexfield/index.ts`               | 3     | 0       | 1       |
| 1   | `kit/identity/ui/Portrait.svelte`     | 97    | 2       | 1       |
| 1   | `kit/identity/verify.ts`              | 132   | 2       | 3       |
| 1   | `kit/link/index.ts`                   | 3     | 5       | 1       |
| 1   | `kit/menu/ui.ts`                      | 3     | 2       | 1       |
| 1   | `kit/puzzle/index.ts`                 | 3     | 2       | 1       |
| 1   | `kit/rewards/dialogue.ts`             | 19    | 1       | 1       |
| 1   | `kit/rewards/errands.ts`              | 82    | 3       | 3       |
| 1   | `kit/stealth/index.ts`                | 3     | 4       | 1       |
| 1   | `kit/waypoints/nav-agent.ts`          | 437 ⚑ | 1       | 2       |
| 1   | `kit/waypoints/nav-mesh.ts`           | 82    | 2       | 2       |
| 2   | `kit/explore/index.ts`                | 4     | 3       | 2       |
| 2   | `kit/hexfield/ui/HexField.svelte`     | 112   | 1       | 3       |
| 2   | `kit/hexfield/ui/HexWave.svelte`      | 135   | 1       | 3       |
| 2   | `kit/identity/index.ts`               | 8     | 6       | 4       |
| 2   | `kit/identity/ui/IdentityScan.svelte` | 371 ⚑ | 1       | 6       |
| 2   | `kit/rewards/inventory.ts`            | 83    | 2       | 4       |
| 2   | `kit/rewards/serve.ts`                | 51    | 1       | 1       |
| 2   | `kit/waypoints/waypoint-table.ts`     | 74    | 1       | 2       |
| 3   | `kit/hexfield/ui.ts`                  | 5     | 3       | 2       |
| 3   | `kit/identity/ui.ts`                  | 4     | 1       | 2       |
| 3   | `kit/rewards/index.ts`                | 9     | 7       | 5       |
| 3   | `kit/rewards/ui/Inventory.svelte`     | 217   | 1       | 4       |
| 3   | `kit/waypoints/index.ts`              | 10    | 10      | 4       |
| 4   | `kit/rewards/ui.ts`                   | 3     | 0       | 1       |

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

- `pnpm vitest --run src/lib/kit/alert src/lib/kit/atlas src/lib/kit/butler src/lib/kit/explore src/lib/kit/hexfield src/lib/kit/identity src/lib/kit/link src/lib/kit/menu`, `pnpm depcruise`, `pnpm check`, then `pnpm verify`.

## Review

Empty until the plan is `reviewing`.
