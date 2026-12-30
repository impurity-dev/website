---
status: todo
priority: 19
summary: Review bottom-up 4 of 26, sims: topology and the system’s first half; 34 files, 4073 lines.
needs: [review-up-environment]
---

# Review bottom-up 4 of 26: sims: topology and the system’s first half

## Goal

The pure simulators: topology, consensus, and the lower half of the city engine (levels 0–1 of its own imports).

Owner, 2026-12-28: review bottom up, and start to untangle this: collections of files from the simplest components to the most complex, so each is untangled before what stands on it. The earlier top-down reviews (the god objects: StreetSet, Chase, WorldHost) come last, once everything they stand on has been walked.

This tier is **34 files, 4073 lines, 3 over 300 lines (⚑)**. It may import only earlier tiers (`content`, `core/data`, `core/lifecycle`, `core/machine`). Nothing is changed until the owner has decided each point in "For the 1:1".

## Spec

The collection to review is the table below.

Walk it in the order below: **Lv** is the file's depth among this tier's own imports (0 imports nothing here; a higher level stands on lower ones). **Used by** counts every file in `src/lib` that imports it, **Imports** what it imports. A file with a high Used by is the costly one to change; read it with its co-located `*.test.ts` and `_stories/`.

| Lv  | File                                         | Lines | Used by | Imports |
| --- | -------------------------------------------- | ----- | ------- | ------- |
| 0   | `sims/system/clock.ts`                       | 5     | 3       | 0       |
| 0   | `sims/system/consensus/partition.ts`         | 21    | 11      | 0       |
| 0   | `sims/system/consensus/raft.ts`              | 358 ⚑ | 2       | 0       |
| 0   | `sims/system/messages.ts`                    | 131   | 0       | 0       |
| 0   | `sims/system/ops/alerts.ts`                  | 53    | 2       | 0       |
| 0   | `sims/system/ops/safety.ts`                  | 109   | 2       | 1       |
| 0   | `sims/system/ops/workload.ts`                | 156   | 2       | 1       |
| 0   | `sims/system/random.ts`                      | 10    | 2       | 0       |
| 0   | `sims/system/script.ts`                      | 55    | 1       | 0       |
| 0   | `sims/system/services/edge/calls.ts`         | 32    | 5       | 1       |
| 0   | `sims/system/services/fleet/containers.ts`   | 106   | 1       | 1       |
| 0   | `sims/system/services/fleet/fleet.ts`        | 445 ⚑ | 2       | 2       |
| 0   | `sims/topology/messages.ts`                  | 8     | 0       | 0       |
| 0   | `sims/topology/serve.ts`                     | 9     | 1       | 0       |
| 0   | `sims/topology/topology.ts`                  | 388 ⚑ | 3       | 2       |
| 0   | `sims/topology/view.ts`                      | 43    | 1       | 2       |
| 1   | `sims/system/consensus/group.ts`             | 82    | 3       | 1       |
| 1   | `sims/system/env.ts`                         | 151   | 2       | 3       |
| 1   | `sims/system/merge.ts`                       | 175   | 4       | 1       |
| 1   | `sims/system/services/data/rebalance.ts`     | 87    | 1       | 1       |
| 1   | `sims/system/services/edge/router.ts`        | 17    | 2       | 1       |
| 1   | `sims/topology/index.ts`                     | 6     | 32      | 3       |
| 1   | `sims/topology/topology-layout.ts`           | 68    | 1       | 1       |
| 2   | `sims/system/consensus/network.ts`           | 180   | 2       | 1       |
| 2   | `sims/system/directory.ts`                   | 14    | 12      | 1       |
| 2   | `sims/system/ops/telemetry.ts`               | 105   | 2       | 2       |
| 2   | `sims/system/services/fleet/orchestrator.ts` | 241   | 5       | 4       |
| 2   | `sims/topology/CityMap.svelte`               | 281   | 1       | 2       |
| 3   | `sims/system/cluster.ts`                     | 198   | 2       | 3       |
| 3   | `sims/system/services/edge/gateway.ts`       | 158   | 1       | 3       |
| 3   | `sims/system/services/edge/ingress.ts`       | 169   | 1       | 3       |
| 3   | `sims/system/services/edge/serving.ts`       | 143   | 2       | 2       |
| 3   | `sims/system/services/service-registry.ts`   | 66    | 1       | 2       |
| 3   | `sims/topology/ui.ts`                        | 3     | 0       | 1       |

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

- `pnpm vitest --run src/lib/sims/system src/lib/sims/topology`, `pnpm depcruise`, `pnpm check`, then `pnpm verify`.

## Review

Empty until the plan is `reviewing`.
