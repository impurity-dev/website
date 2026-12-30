---
status: todo
priority: 20
summary: Review bottom-up 5 of 26, sims: the system’s upper half; 14 files, 2904 lines.
needs: [review-up-sims-core]
---

# Review bottom-up 5 of 26: sims: the system’s upper half

## Goal

The upper half of the city engine: services, scenarios and the city that composes them.

Owner, 2026-12-28: review bottom up, and start to untangle this: collections of files from the simplest components to the most complex, so each is untangled before what stands on it. The earlier top-down reviews (the god objects: StreetSet, Chase, WorldHost) come last, once everything they stand on has been walked.

This tier is **14 files, 2904 lines, 3 over 300 lines (⚑)**. It may import only earlier tiers (`core/data`, `core/lifecycle`, `sims/system`, `sims/topology`). Nothing is changed until the owner has decided each point in "For the 1:1".

## Spec

The collection to review is the table below.

Walk it in the order below: **Lv** is the file's depth among this tier's own imports (0 imports nothing here; a higher level stands on lower ones). **Used by** counts every file in `src/lib` that imports it, **Imports** what it imports. A file with a high Used by is the costly one to change; read it with its co-located `*.test.ts` and `_stories/`.

| Lv  | File                                    | Lines | Used by | Imports |
| --- | --------------------------------------- | ----- | ------- | ------- |
| 0   | `sims/system/scenarios.ts`              | 424 ⚑ | 1       | 4       |
| 0   | `sims/system/services/data/cache.ts`    | 190   | 2       | 4       |
| 0   | `sims/system/services/data/derived.ts`  | 133   | 2       | 5       |
| 0   | `sims/system/services/data/ledger.ts`   | 367 ⚑ | 4       | 5       |
| 0   | `sims/system/services/data/log.ts`      | 123   | 4       | 3       |
| 0   | `sims/system/services/fleet/agent.ts`   | 96    | 1       | 4       |
| 0   | `sims/system/services/fleet/control.ts` | 298   | 5       | 6       |
| 0   | `sims/system/services/platform.ts`      | 109   | 1       | 3       |
| 1   | `sims/system/ops/audit.ts`              | 118   | 2       | 5       |
| 1   | `sims/system/ops/vitals.ts`             | 110   | 2       | 6       |
| 1   | `sims/system/services/data/pump.ts`     | 229   | 2       | 5       |
| 2   | `sims/system/city.ts`                   | 461 ⚑ | 2       | 23      |
| 3   | `sims/system/live.ts`                   | 203   | 1       | 8       |
| 4   | `sims/system/index.ts`                  | 43    | 17      | 25      |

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

- `pnpm vitest --run src/lib/sims/system`, `pnpm depcruise`, `pnpm check`, then `pnpm verify`.

## Review

Empty until the plan is `reviewing`.
