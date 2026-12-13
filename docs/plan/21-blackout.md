---
status: todo
priority: 21
summary: The Blackout becomes fault scripts on the real city, in first person, ending in the tower.
needs: [non-engineer-walk, places-redesign]
feature: features/watcher.md
---

# The Blackout in the city

## Goal

Today the Blackout (`visit/blackout/`, `blackout` opens it any time) is its own small model
(`game.ts`, `waves.ts`) with a flat drawing. Make it the **real city failing**: four waves as
fault scripts on the live engine, played in first person, every wave winnable fully equipped and
with nothing.

## Spec

```mermaid
flowchart LR
  w1["1 cascading failure<br/>wards go dark"] --> w2["2 overload<br/>canals back up"] --> w3["3 region split<br/>the bridge breaks"] --> w4["4 poison messages<br/>the eye grows"] --> tower["tower: lights up<br/>ward by ward"] --> reveal["reveal"]
```

- Engine: `sims/system` (`city.ts`, `network.ts` for cuts, `partition.ts`, `raft.ts`,
  `merge.ts`, `alerts.ts`, `telemetry.ts`, `safety.ts`). A fault script is **data** (seeded, pure):
  ordered `{ at, fault }` steps (`kill machine`, `cut link`, `flood service`, `poison topic`) the
  engine applies; the city reads state (`sims/system/live.ts`) and already shows dead machines
  dark, slow ones glowing, a cut bridge broken.
- Faults are chapters of the hub's machine (`visit/city/hub/`), a state per fault; things you walk
  to and fix: typed `jump` over a dark deck, a sentry holding a chokepoint with a typed phrase.
  Orchestrate with bus events, not by calling rule objects. Only the director starts or stops a
  scene.
- **Rewards change what you can do** ([DESIGN.md](../DESIGN.md#sections-and-rewards)): Objective
  (set what is shed first), Kit (gradual rollback, backoff with jitter), Lens (metrics and traces;
  without it, symptoms only), Map and Replay (dependency lines, blast radius, replay), Line (call
  for help any time). **Every wave winnable with none**; missing rewards give joke substitutes and
  a friendly jibe (kept).
- **Region split:** a merge that keeps both concurrent writes (`merge.ts`); newest-write-wins
  loses one and is never called safe (`safety.ts` `no lost add or count` must hold).
- Tempting mistakes behave as in real life and are recoverable; hints name only available
  actions. The platform is invented, never an employer's system or incident.
- Every action reachable at 375x667. Never locks: `skip`, `ghost`, `blackout`, `/resume` work.
- Last wave in the tower: the city lights up ward by ward, an incident review, contact, own
  music and effects. Then [the reveal](story-reveal.md).
- New words (`app/game-commands.ts`) also go in the opening's `BLOCKED` or `HARMLESS`.
- Delete at the end: the old model (`game.ts`, `waves.ts`, `wave.ts`, `City.svelte`,
  `Services.svelte`) and its flat drawing.

## Tasks

- [ ] A fault-script type and a pure runner in `sims/system` (`faults.ts`) with a seeded test that a
      healthy city plus each script reaches the same end every run.
- [ ] Wave 1 and 2 as scripts and hub chapters; tests: winnable with each reward alone and with none.
- [ ] Wave 3: the region split and the merge; test both writes survive.
- [ ] Wave 4: poison messages and the eye; test shedding in order.
- [ ] The tower finale: lights, incident review, contact.
- [ ] Each tempting mistake: behaves as stated; a test per mistake and its recovery.
- [ ] `docs/machines/watcher-and-fight.md` updated with the new moves; `features/watcher.md`,
      `features/city-system.md`.
- [ ] Delete the old model; `architecture.test.ts` still passes.
- [ ] A planted bug per new rule in `scripts/mutations.mjs` (run in CI only).

## Verify

- `pnpm vitest --run src/lib/visit src/lib/sims`, `pnpm check`, then `pnpm format`, `pnpm lint`,
  `pnpm test`.
- Captures of each wave at 1600x900 and 390x780. **Done when** a non-engineer can say why each
  wave happened ([non-engineer-walk](non-engineer-walk.md)).

## Review

Filled in when the work reaches `reviewing`.
