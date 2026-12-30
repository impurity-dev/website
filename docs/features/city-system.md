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

`sims/system/`: 47 machines of `sims/topology` on one clock (`cluster.ts`, 10 ms) and one network
(`network.ts`: zones, regions, isolation, a cuttable bridge, slow machines, loss). Pure and
seeded: `new City(seed)`, `city.run(ms)`. Faults: `world.kill/killZone/isolate/cutBridge/slow/repair`.

- A retry keeps the write's **same id**.
- `derived.ts` refuses a lower epoch and refuses gaps, and says where to resume, so a store that
  lost its memory is replayed. Malformed records become dead letters.
- `merge.ts`: `register` (last writer wins, **the loser is gone**), `set` (add wins), `counter`,
  `document` (siblings). Stores merge the key's whole state, so order and repeats don't matter.
- The single log group is a **simplification**: real partitions have their own leaders.

## Orchestration (`services/fleet/agent.ts`, `orchestrator.ts`)

State is committed in the control plane's log.

- An agent beside each machine sends heartbeats and obeys the leader.
- NotReady after 5 s silent. A new leader judges nothing for 5 s, and nothing when most of the
  fleet looks silent.
- A job every 20 s, placed on the least busy Ready worker under a new epoch, so a stale finish is
  fenced. A job's work is only a delay: say so.
- `cordon` is refused if no other instance would serve.

## Rebalancing (`services/data/rebalance.ts`)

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
- `alerts.ts`: a healthy run raises none (`quiet.integration.test.ts`, 40 minutes; slow, so mutation lists
  skip it).
- `telemetry.ts`: message rates and the hops of a traced request (`city.trace()`).
- Shell: `top`, `logs`, `trace`, `map`, `cordon`, `uncordon`, `rebalance`, `slots`, `jobs`.

## The apps (`services/fleet/fleet.ts`, `containers.ts`, `serving.ts`)

What the city runs for its users: `web`, `api`, `jobs`. Wanted state (version, replicas) and
placement (instance → worker, ready or not) are entries in the control plane's log, so every
member agrees and a new leader carries on. The leader's loops are level-triggered and ask again
if a step did not land.

```mermaid
flowchart LR
  leader["control leader<br/>plan() every 500 ms"] -->|"app-deploy, app-scale,<br/>inst-new, inst-bind, inst-drop"| log["control log (Raft)"]
  log --> fleet["Fleet (every member)"]
  agent["agent beside each worker<br/>containers"] -->|"beat + what it runs"| leader
  leader -->|"orders: revision + instances"| agent
  fleet -.->|"ready instances"| edge["serving: edge balances traffic"]
```

- **Loops**: rollout (surge 1, never below `minAvailable`), scheduler (fits CPU, spreads an app),
  drain (one at a time within the same minimums), autoscaler (out at once, in after 15 s low),
  eviction (silent over 9 s; held when most workers are silent at once).
- **Workers** are the `consumers` and `batch` machines (8 CPU each); jobs and instances share them.
- An agent never lets older orders undo newer (`revision` = the leader's commit index). A hung
  instance fails readiness, then is restarted; a crashing version backs off, doubling to 12 s.
- `inst-state` entries carry what agents report, so ready counts are committed and a planned
  removal is refused at apply (`budget`), the same on every member. `capacity` is checked at bind.
- `serving.ts` is **counted traffic, not sent through the request path**: the apps' own load
  (`env.load`), 11 requests a second an instance, one retry elsewhere.
- Shell: `get`, `scale`, `deploy`, `rollback`, `drain` in the lab ([resume](resume.md)).

## What is built from the log, and what is shown

- `derived.ts` offers three protections that can be switched off (`env.safeguards`): refusing a
  repeated offset (`idempotency`) and merging registers by clock (`ordering`). Off, `applied-once`
  and `monotonic` break; `city.rebuild()` reads the log again and puts it right.
- A record the consumers cannot parse is retried, then set aside (`city.deadLetters`);
  `city.replay()` marks them fixed and rebuilds. The pump asks each store where it has got to every
  2 s even with nothing to send, so a store that lost its place is taught the log again.
- `env.journeys` follows each write: accepted, in the ledger, in the log, in the graph, in the
  west copy. `network` has dials: `loss`, `duplication` (only the data's path: never requests or consensus), `delay`,
  `wideDelay`, `stretch`; `city.splitRegions(cut)` is the bridge.
- `complete` and `converge` are checked only once the stores have caught up and nothing new is on
  its way, so a busy city rarely reaches them; tests quiesce first.
