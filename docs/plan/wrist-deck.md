---
status: reviewing
summary: Voxel arms, the wrist deck, legs and parkour, and seven chase legs with fights; four phases built.
feature: features/wrist.md
---

# Arms, the wrist deck, legs and the chase's moves

## Goal

A wrist device with a screen (the assistant WINSLOW talks through it, with the menu on it), brought
up and down by typing; detailed voxel first-person arms that move as you walk; legs only when they
do something (vault, leap, drop, slide, climb). Paused 2026-12-08 at the owner's word, resumed
2026-12-09/10.

## Spec

```mermaid
flowchart LR
  typed["lookat / lookaway"] --> deck["WristDeck (kit/wrist)"] --> arms["ViewBody (engine/viewmodel)"]
  walker["Walker: move begins (PARKOUR)"] --> legs["LegActor"] --> arms
```

- Files: `engine/viewmodel/` (`model.ts`, `pose.ts`, `acts.ts`, `legs.ts`, `form.ts`,
  `presence.ts`, `body.ts`), `kit/wrist/` (`deck.ts`, `WristScreen.svelte`),
  `visit/street/moves.ts` (`PARKOUR`, each move's seconds and the eyes' path). Full detail:
  [features/wrist.md](../features/wrist.md).
- Rules: arms in the deck's green; hands rest low, palms in; `kill` and `pkill` fire from the deck;
  a move waits until the one under way is `LEG_HOLD` (40%) in; `fall` at once.
- The chase is seven legs, a fight in each (pounce, strike, ambush, swarm), quicker each leg down
  to 70%; a run may take up to 6 s. Leg 6 starts on the car's roof (leap, it gives way, run the
  aisle, leap off).
- Never changes: nothing locks; no clipping on any way (a test per ground).

## Tasks

- [x] Phase 1: no peek; a small bracer deck mirroring the terminal; arm acts; `kill` from the deck.
- [x] Phase 2: legs and parkour; `moves.ts`; planted bugs (5), walker tests.
- [x] Phase 3: two more legs, a fight in every leg. Checkpoint passed (owner, 2026-12-10).
- [x] Phase 4: a gloomier alley, a dangerous chase, a Mirror's Edge camera (lean, heartbeat, tearing).
- [x] `lookat` readable at 390x780; the arms in the arcade, safehouse, fall and a section's realm.
- [x] Docs: `features/wrist.md`, `movement.md`, `machines/view.md`, `DESIGN.md`.

## Verify

- `pnpm vitest --run src/lib/engine/viewmodel src/lib/kit/wrist src/lib/visit/street`, `pnpm check`.
- Captured at 1600x900 and 390x780 (rest, train, stairs, jump, the fall); `gates` not captured
  (needs the token).

## Review

- **Changed:** your arms and a small wrist screen where WINSLOW talks; legs show in leaps and
  vaults; the chase is seven legs with a fight each; the camera leans into turns.
- **Look at:** `lookat`, then the whole chase; on a phone the legs sit over the arms.
- Open question: the gantry's slide was dropped (nothing low stands there). Put something there to
  slide under, or leave it?
- Owner, 2026-12-10: arms great; phases 1 to 4 each passed their checkpoint.
- [ ] Sign-off: the owner accepts, or says what to change.
