---
status: done
summary: The journey's puzzles, rewards and crew lines, playable from the causeway to the summit.
feature: features/city.md
---

# The journey's content

## Goal

A full visit to the summit with all five rewards, on desktop and phone, with `skip` and `cd` at every step.

## Spec

```mermaid
flowchart LR
  c1["causeway<br/>mount"] --> c2["lift<br/>unit Requires"] --> c3["gateway<br/>ss, curl"] --> c4["ledger<br/>quorum 2 of 3"] --> c5["canal<br/>stuck consumer"] --> c6["yards<br/>replay"] --> c7["tower key<br/>chmod, ssh -i"]
```

- `visit/city/hub/` (`hub.ts`, `chapters.ts`, `world.ts`); puzzles in `kit/puzzle` state what the
  world must look like, never the keys; `hint` climbs a ladder; `skip puzzle` and `ghost` pass; the
  machine world is pure and uses `/etc /mnt /dev /var`. Rewards: `kit/rewards/` (evidence from
  résumé content, never written there).
- A reading task before each reward; `skip reward`; crew lines. `city.go` asks `journey.gate`; `cd`
  is never gated.

## Tasks

- [x] The seven chapters and five rewards, desktop and phone.
- [x] A reading task before each reward, `skip reward`, crew lines.

## Verify

- `pnpm vitest --run src/lib/visit/city/hub src/lib/kit/puzzle`; a full run at both sizes.

## Review

- **Changed:** the whole journey plays end to end (2026-12-03).
- **Look at:** nothing outstanding; the harder walk is [journey-quick-time](journey-quick-time.md).
- [x] Sign-off: accepted by the owner (done 2026-12-03).
