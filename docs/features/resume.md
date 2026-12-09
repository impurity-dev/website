# The résumé page and its lab

[Documents](../README.md) · Plan: [6, the lab on the engine](../plan/06-resume-lab.md)

```mermaid
flowchart TD
  content["content/*.json"] --> page["ResumePage.svelte (/resume)"]
  content --> game["the game's realms"]
  page --> term["ResumeTerminal + resume-commands.ts"]
  page --> lab["lab.ts (one sim shown at a time)"]
  lab --> pipe["sims/pipeline"]
  lab --> plat["sims/platform"]
  pipe --> viz["sims/viz"]
  plat --> viz
  term -->|"drives, brings forward"| lab
```

## The page

- Prerendered, shareable, printable. Works in any browser and without JavaScript, so it never
  imports Babylon or `$lib/app`. Check the printout after layout changes.
- A hacker's dossier: monospace, square 1px borders, each block headed by the command that would
  print it. No gradients, glass or pill chips.
- Lead with distributed systems. `distributed.json` claims must trace to the jobs.
- `cd`/`cat` scroll to `data-path` elements (`navigate.ts`): mark every new block.
- Content rules: [`content/README.md`](../../src/lib/content/README.md).

## Shared viz (`sims/viz/`)

`runner.ts` (real-time pacing), `scenario.ts`, `chart.ts`, `sim.css`, and `wires.ts`, which
defines each curve once for both the line and its traffic. `lab-facts.ts` feeds the top bar.

## Pipeline sim (`sims/pipeline/`)

```mermaid
flowchart LR
  subgraph region["each of two regions"]
    p["producer + outbox"] --> log["replicated partitioned log<br/>ISR, high watermark"]
    log --> c["consumer group<br/>at least once, DLQ"]
    c --> g["graph replica<br/>LWW on hybrid clocks"]
  end
  log <-->|mirror| other["other region's log"]
```

- `system.ts` runs it, `safety.ts` checks its promises live. Coordinators are assumed reliable.
- Capacity is limited: 5 events/s per service is healthy, about 7 misses the SLO, from 8 the
  backlog grows. Those alerts are real; don't hide them. The page reads `Pipeline.saturated`
  (the backlog), never the dial.

## Cluster sim (`sims/platform/`)

A container orchestrator modelled on Kubernetes. **Never name that product, its tools or `etcd`
in UI or output** (tested).

| File             | Holds                                                                 |
| ---------------- | --------------------------------------------------------------------- |
| `raft.ts`        | State store: pre-vote, check-quorum, current-term commit              |
| `state.ts`       | Replicated state machine; preconditions and lease fences              |
| `controllers.ts` | Level-triggered scheduler, node lifecycle, rollout, drain, autoscaler |
| `agent.ts`       | Per-machine runtime                                                   |
| `cluster.ts`     | Network, control-plane hosts (stale caches), ingress, faults          |
| `safety.ts`      | Live invariants                                                       |
| `session.ts`     | Shared by `Cluster.svelte` and the terminal                           |

Correctness is the point. After changing a rule, plant the bug (drop the fence, forget the vote)
and confirm a test goes red.

## Theme

- The terminal's theme colours the whole page: `ResumePage` owns it (`loadTheme`), binds it into
  `ResumeTerminal`, and sets `--bg`, `--text`, `--strong`, `--green` from `pagePalette(theme)`
  (`kit/shell/palette.ts`); panel, line and dim colours are mixed from those in CSS. Print stays
  black on white.
- **Nexus is the default** (`DEFAULT_THEME`), here and in the game; it has no accent of its own, so
  the page takes the résumé green. A saved choice wins over the default.
