# The city's engine

[Documents](../README.md) · What it means in the world: [DESIGN.md](../DESIGN.md#the-city-means-the-system)

## Request path

```mermaid
flowchart LR
  w["workload.ts"] --> i["ingress<br/>token bucket per priority"]
  i --> g["gateway<br/>timeouts, jittered retries,<br/>breaker, shedding"]
  g --> p["platform"] --> c["cache<br/>one flight per key,<br/>marked stale answers"]
  c --> l["ledger<br/>3 shards, Raft across 3 zones"]
  l -->|"outbox, at least once"| log["log<br/>1 Raft group, 3 partitions"]
  log -->|"pump: lease + epoch"| d["derived<br/>graph, search, batch, mirror"]
  control["control<br/>Raft: leases with epochs"] -.-> log
```

`sims/system/`: 47 machines of `sims/topology` on one clock (`world.ts`, 10 ms) and one network
(`network.ts`: zones, regions, isolation, a cuttable bridge, slow machines, loss). Pure and
seeded: `new City(seed)`, `city.run(ms)`. Faults: `world.kill/killZone/isolate/cutBridge/slow/repair`.

- A retry keeps the write's **same id**.
- `derived.ts` refuses a lower epoch and refuses gaps, and says where to resume, so a store that
  lost its memory is replayed. Malformed records become dead letters.
- `merge.ts`: `register` (last writer wins, **the loser is gone**), `set` (add wins), `counter`,
  `document` (siblings). Stores merge the key's whole state, so order and repeats don't matter.
- The single log group is a **simplification**: real partitions have their own leaders.

## Orchestration (`services/agent.ts`, `orchestrator.ts`)

State is committed in the control plane's log.

- An agent beside each machine sends heartbeats and obeys the leader.
- NotReady after 5 s silent. A new leader judges nothing for 5 s, and nothing when most of the
  fleet looks silent.
- A job every 20 s, placed on the least busy Ready worker under a new epoch, so a stale finish is
  fenced. A job's work is only a delay: say so.
- `cordon` is refused if no other instance would serve.

## Rebalancing (`services/rebalance.ts`)

12 slots (`slotOf`) live on shards. One move at a time; slots never split.

```mermaid
sequenceDiagram
  participant C as control leader
  participant A as old shard
  participant B as new shard
  C->>A: freeze (no writes, in its log)
  C->>B: handoff (data + write ids, merged)
  C->>A: release (drop, remember where)
  Note over A,B: callers get moved or busy, never a lost write
```

## Promises and watching

- `safety.ts`: one leader per term, committed stays, acked writes durable, one lease holder per
  epoch, stale fenced, applied once and in order, shedding in order, no lost add or count,
  `one-owner` per slot.
- `alerts.ts`: a healthy run raises none (`quiet.test.ts`, 40 minutes; slow, so mutation lists
  skip it).
- `telemetry.ts`: message rates and the hops of a traced request (`city.trace()`).
- Shell: `top`, `logs`, `trace`, `map`, `cordon`, `uncordon`, `rebalance`, `slots`, `jobs`.

**Not built:** rollout, drain and autoscaler as city services. The lab sims still run on their own
([resume-lab](../plan/19-resume-lab.md)); they share only `raft.ts`, `random.ts`, `clock.ts`.
