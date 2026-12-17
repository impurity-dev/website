---
status: todo
priority: 10
summary: Replace loose Map<string, X> and Record<string, X> tables with small classes that say what they hold, and stop exposing raw maps.
needs: [split-god-classes]
feature: features/architecture-review.md
---

# Fewer string-keyed maps

## Goal

Owner, 2026-12-17: remove the `Map<string, XYZ>`s around, cut the junk, and use proper classes
where we can. Today there are **94** `Map<string, ...>` and **140** `Record<string, ...>` in
`src` (tests and stories left out), in about 60 files. A bare map says nothing about what its keys
are, lets any reader reach in and change it, and repeats the same get-or-create, count and
iterate-in-order code in every file. This plan finds what each one is and gives it a name.

It runs after `split-god-classes`: that plan moves the code these maps live in, and doing both at
once would fight over the same lines.

## Spec

### What each table is, and what it becomes

```mermaid
flowchart LR
  m["Map&lt;string, X&gt; / Record&lt;string, X&gt;"] --> q{"what is it?"}
  q -->|"named things, each once"| reg["Registry&lt;T&gt;"]
  q -->|"a number per name"| tally["Tally / Eased"]
  q -->|"cells in space, key 'x,z'"| grid["CellGrid&lt;T&gt;"]
  q -->|"one concept with rules"| own["its own class"]
  q -->|"closed set of keys"| union["Record&lt;Union, X&gt;"]
```

| Kind                                      | Where it is today (examples)                                                                                                                                                                                               | Becomes                                                                                                                                                                                   |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Registry**: named things, each once     | `entry.ts` `realms`; `frame-perf.ts` `knobs`; `admin/graph.ts` nodes; `Hub` `mounts`; `viz/layout.ts` places; `topology.ts` groups                                                                                         | `core/registry.ts` `Registry<T>`: `add` refuses a duplicate, `get` throws on a miss, `find`, `names`, iterates in order added                                                             |
| **Tally**: a number per name              | `place-realm.ts` `things`/`heat`/`pinged`; `metropolis.ts` `reach`; `hub.ts` `waves`; `pump.ts` `cursor`/`sent`/`probed`; `fleet.ts` `low`; `vitals.ts` `since`                                                            | `core/tally.ts` `Tally` (`add`, `get` with a default, `ease`, `decay`, `clear`), one class instead of `get(k) ?? 0` everywhere                                                            |
| **Grid**: cells in space keyed `"x,z"`    | `nav.ts` `Grid`; `test/clearance.ts` `cells`; `arcade/room/walkways.ts` `bins`; `engine/voxels/latticed.ts` `known`; `facade.ts` `lights`                                                                                  | `core/cell-grid.ts` `CellGrid<T>` keyed by two integers (no string built per lookup)                                                                                                      |
| **Relation**: one name to another         | `safety.ts` `leaders`/`holders`; `ledger.ts` `applied`/`pending`; `telemetry.ts` `traceOf`; `hub/box.ts` `modes`                                                                                                           | its own small class (`Leaders`, `Holders`) with the verbs the code uses, or `Registry<string>`                                                                                            |
| **Sim state shown to the world**: exposed | `fleet.ts` `apps`/`instances`; `control.ts` `leases`; `containers.ts` `running`; `agent.ts` `running`; `safety.ts` `ledgers`; `cache.ts` `entries`; `ledger.ts` `store`; `orchestrator.ts` `jobs`; `telemetry.ts` `traces` | a class per concept (`Leases`, `Instances`, `Entries`) whose methods are what callers do; no `readonly x = new Map` for others to reach into                                              |
| **Per-key bookkeeping**: with a record    | `pump.ts` `tries`; `cache.ts` `heat`/`flights`; `ingress.ts` `open`; `calls.ts` `open`; `gateway.ts` `breakers`                                                                                                            | `Registry<Class>` of a small class that holds the record and its rules (`Retries`, `Flights`, `Breakers`)                                                                                 |
| **Memo / cache**                          | `face/sprites.ts` `bases`; `face/pixels.ts` `cache`; `exhibit-docs.ts`; `arcade/screens.ts` `played`                                                                                                                       | `core/memo.ts` `Memo<K, V>` (compute once, `clear`) where it is a real memo; else a `Tally`                                                                                               |
| **`Record<string, X>` as a bag**          | `messages.ts` (app, engine), `shell/commands.ts`, `shell/hints.ts`, `lab.ts`, `schema.ts`, `moves.ts`, `chase.ts`, `acts.ts`, `merge.ts`                                                                                   | keys named: `Record<Union, X>` where the set is closed (the compiler then checks it is complete); a class where it is a table with behaviour; left alone where it is JSON from `content/` |

### Rules

- **No exposed raw map.** A `Map` or `Set` field is `private`; the class offers what callers do,
  never `.get`, `.set` and `.delete` on its inside. (`ReadonlyMap` views for a read-only screen are
  fine, and say so.)
- **Same behaviour, same order.** Iteration order is order of insertion everywhere today: the new
  classes keep it. Seeded sims must give the same numbers: `director.property.test`, the
  `sims/system` property tests and the city tests are the proof, run before and after each folder.
- **One new class is made once and used.** `Registry`, `Tally`, `CellGrid`, `Memo` are written first,
  with their own tests (every test asserts), then each folder adopts them; no class is added for a map
  that only one place reads and that stays a plain local variable inside one function.
- A **local** `new Map` inside a function that builds and returns data (`build*`) is left alone: the
  target is state that lives on an object. Say each such case in the file's table row, with the reason.
- Classes follow `docs/CODEQUALITY.md`: one `props` object, `DisposableManager` for teardown, members
  not function bags.
- **Guard (grows tighter):** a test in `architecture.test.ts` counts `Map<string` and
  `Record<string` in non-test `src` and fails if the count goes up; the number written into the test
  is lowered in each task below. A planted bug in `scripts/mutations.mjs` for `Registry` (a duplicate
  is accepted) and for `Tally.ease`.
- **Not built:** no change to what is drawn, heard or simulated; no change to `content/` JSON
  shapes; the `Commands`/`Events` bus tables keep their `Record<name, payload>` types (they are the
  message contracts, keyed by a closed union already, which is the right shape).

### Order

1. The four shared classes with tests: `Registry`, `Tally`, `CellGrid`, `Memo` (`core/`).
2. `engine/` and `kit/` (frame-perf, waypoints mesh, voxels, face, audio, puzzle).
3. `visit/` (place-realm, hub, metropolis, arcade, street).
4. `app/` (entry realms, admin graph and tree).
5. `sims/` last and carefully: `sims/system` and its property tests are the strongest cover, and
   exposed maps there are read by `sims/viz` and `visit`, so each exposed map becomes a class
   in the same change as the readers.
6. The `Record<string, ...>` pass, folder by folder, once the maps are done.

## Tasks

- [ ] Inventory: a table of every `Map<string` and `Record<string` in non-test `src` with its kind
      from the table above and the decision (class, union, leave with reason); put it in
      `docs/features/architecture-review.md`.
- [ ] `core/registry.ts`, `core/tally.ts`, `core/cell-grid.ts`, `core/memo.ts`, each with tests.
- [ ] The guard test, with today's counts (94 and 140), and its two planted bugs.
- [ ] `engine/` and `kit/` adopt them; counts lowered.
- [ ] `visit/` adopts them; counts lowered.
- [ ] `app/` adopts them (`realms`, admin graph and tree); counts lowered.
- [ ] `sims/`: a class per exposed concept, readers moved in the same change; the property tests unchanged and green.
- [ ] The `Record<string, ...>` pass: closed key sets get their union; bags with behaviour get a class; the rest are listed with a reason.
- [ ] `docs/CODEQUALITY.md`: a short rule ("no exposed raw map; name the table"); `docs/features/` docs that name a map by field are updated.

## Verify

- After each folder: `pnpm vitest --run <folder>`, `pnpm check`, and the seeded sims before and after
  give the same numbers (`pnpm vitest --run src/lib/sims src/lib/app/director.property.test.ts`).
- `pnpm verify` at the end; play the opening and the city at 1600x900 and 390x780 (`--mute-audio`)
  because `CellGrid` touches voxels and nav.
- The guard's counts are the proof of progress: the Review lists the two numbers, before and after.
- Planted bugs (CI only): `Registry` takes a duplicate; `Tally.ease` never reaches its target.

## Review

Filled in when the work reaches `reviewing`.
