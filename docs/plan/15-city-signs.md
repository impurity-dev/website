---
status: todo
priority: 15
summary: Four more things in the city that mean something in the system: hot key, dead letters, terms and leases, leader change.
feature: features/city-system.md
---

# The city's remaining signs

## Goal

The design says every moving thing comes from system state
([the meaning table](../DESIGN.md#the-city-means-the-system)). Four rows have no visible sign yet.

## Spec

Each sign is a **view of engine state**: the city reads `sims/system/live.ts`'s per-frame state, per
pod or street, via per-instance data (storage buffer), never by rebuilding meshes
(`visit/city/realm/pods.ts`, `streets.ts`, `ocean.ts`, `tower-town.ts`).

| Sign                                      | In the system                          | Drawn as                                                                       | State source                               |
| ----------------------------------------- | -------------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------ |
| A hot key at the cache                    | One key takes most reads               | A pod at Cache Market glowing hotter, its street's pulses thick                | `telemetry.ts` message rates per key       |
| Dead letters and partitions as barges     | Undeliverable messages; log partitions | Barges on the canals; a stuck one sits still with a red lamp                   | `partition.ts`, queue depth in `services/` |
| The tower's terms and leases              | Raft term; lease epoch                 | A counter ring on the tower that ticks on a new term; the lease holder's crown | `raft.ts` term, `group.ts` leader          |
| A captured leader change and slow machine | An election; a slow node               | The crown moves between pods with a flash; a slow pod's glow stutters          | `raft.ts`, `live.ts` slow flag             |

- Truthful: a sign appears only when the state is real (a test per sign builds an engine state with
  and without the condition and checks the instance data differs).
- `quiet` mode (the tutorial) shows none of them; labels clear of crew channel, HUD, terminal.
- **Done when** each row has a capture of it happening, both sizes.

## Tasks

- [ ] Hot key: expose the hottest key per cache pod from `telemetry.ts`; pod glow in `pods.ts`.
- [ ] Barges: dead-letter and partition depth to boats on canal lanes (`traffic.ts` lanes); stuck
      state test.
- [ ] Tower term and lease: counter ring in `tower-town.ts`; test it ticks on a new term only.
- [ ] Leader change and slow machine: crown animation and slow-glow in `pods.ts`; seeded test.
- [ ] Captures of each happening (use `fail`, `repair`, `rebalance`). Update `features/city.md`.

## Verify

- `pnpm vitest --run src/lib/visit/city src/lib/sims/system`, `pnpm check`.

## Review

Filled in when the work reaches `reviewing`.
