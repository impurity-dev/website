---
status: todo
priority: 08
summary: The train stays flat as you land and run, the glass roof breaks, and the car slides back as a treadmill until you leap off.
needs: [run-and-hurl]
feature: features/opening.md
---

# The train

## Goal

Owner, 2026-12-21. The train **stays flat** when you jump on, and you start to run. Part of the split of the former plan 03 (owner, 2026-12-21: "draft the first pass on 03, feel free to segment the plan further"). Nothing was dropped; the sibling plans are listed in `docs/PLAN.md`.

## The graph

```mermaid
flowchart TD
  X6{"X6-TRAIN<br/>cd train"} --> ONTO["WRECK-ONTO<br/>you jump onto the flat roof and run"]
  ONTO --> GLASS["WRECK-GLASS<br/>run to the glass roof"]
  GLASS --> POUNCE["WRECK-POUNCE<br/>a monster lands on the car, it dips and shakes"]
  POUNCE --> THROUGH["WRECK-THROUGH<br/>the glass gives, you fall into the car"]
  THROUGH --> GETUP["WRECK-GETUP<br/>you get up in the aisle"]
  GETUP --> SLIDE["WRECK-SLIDE<br/>the car starts to slide back"]
  SLIDE --> TURN["WRECK-TURN<br/>you turn: the car is going into the maw"]
  TURN --> TENT["WRECK-TENTACLES<br/>tentacle guys come up after you; kill a close one"]
  TENT --> TREAD["WRECK-TREADMILL<br/>you run up the car as it falls back"]
  TREAD --> FOES["WRECK-FOES<br/>kill the monsters in front of you"]
  FOES --> LEAP["WRECK-LEAP<br/>you jump off, epically"]
  LEAP --> FLYBY["WRECK-FLYBY<br/>you look back: the car zooms past with monsters on it, until gone"]
  FLYBY --> GETUP2["WRECK-LAND<br/>you get up on the platform"]
  GETUP2 --> X7{"X7-STAIRS"}
```

## What each node is

| ID                | What happens                                                                                                                                                                                        | Words       |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| `WRECK-ONTO`      | The car lies **flat** (no tip as you land: `WRECK.angle` is 0 until the slide). You leap onto it from the roof and your run begins at once.                                                         | `cd train`  |
| `WRECK-GLASS`     | Run along the roof to the glass roof panel (the `panes` are no longer hidden here). Hurled things (`RUN-HURL`) on the way.                                                                          | dodge words |
| `WRECK-POUNCE`    | A monster jumps onto the car behind you. The car **dips and shakes** (a capped rock, `SHAKE`), the camera follows it steadily.                                                                      | none        |
| `WRECK-THROUGH`   | The glass gives under you: shards, a short drop into the car.                                                                                                                                       | none        |
| `WRECK-GETUP`     | You get up in the aisle: the head rises, the arms catch you.                                                                                                                                        | none        |
| `WRECK-SLIDE`     | The car starts to slide back along the rail, the rail's lamps going the other way.                                                                                                                  | none        |
| `WRECK-TURN`      | A cinematic turn of the head: the car's end is going over, into the maw below. Head returns on its own.                                                                                             | none        |
| `WRECK-TENTACLES` | Tentacle guys come up the car after you. One is close: the word is shown.                                                                                                                           | `kill`      |
| `WRECK-TREADMILL` | You run toward the front while the car slides back: it feels like a **treadmill**. The aisle's floor, seats and lamps move rearward under you (`TREADMILL`), your net progress is small and steady. | dodge words |
| `WRECK-FOES`      | Monsters in front of you in the aisle, each cleared by one `kill`.                                                                                                                                  | `kill`      |
| `WRECK-LEAP`      | At the car's end you jump off, a long cinematic leap (the lens kick, slow for a moment).                                                                                                            | none        |
| `WRECK-FLYBY`     | You look back (the cinematic): the car zooms past, below and behind, with monsters on it, into the maw until it is gone.                                                                            | none        |
| `WRECK-LAND`      | You land on the platform and get up.                                                                                                                                                                | none        |

## Spec

- **The train** (owner, 2026-12-21, one rule each, tested): flat until the slide (`WRECK.angle` 0 through `WRECK-ONTO` to `WRECK-GETUP`); the glass roof panel is a `pane` that breaks into shards (`debris`) when the car dips on the pounce and you cross it; the dip and shake are a capped rock (`SHAKE`); the car slides back at `SLIDE` and your feet run at `RUN_PACE`, the net speed is the `TREADMILL` value (small, forward) so the aisle's floor, lamps and seats visibly stream rearward under you; the tentacles are `RUN-FOE` kills of one `kill`; the leap's look back is a cinematic, the car passing under and behind with husks on it until it is gone (a seeded path ending in the maw). The old tip-on-landing (`CAR.landing`, `monster`) and `board` roof collapse become the pounce and the glass.

- Never changes: content is never locked (`skip`, `ghost`, `blackout`, `/resume`, the prompt); no

## Tasks

- [ ] **The train, flat.** `WRECK.angle` 0 through the pounce; the run from the leap on (`ways/train.ts`, `moves.ts`); test that the car does not tip on landing and the eyes' path across the roof has no snap.
- [ ] **Glass and pounce.** The glass roof pane, the pounce's dip and shake (`SHAKE`), the glass breaking into shards, the drop and the get-up; tests of the dip's cap and that the fall through lands in the aisle.
- [ ] **Slide, turn, tentacles.** `WRECK-SLIDE`, the cinematic turn to the maw, tentacle guys climbing the car, one close one killed by `kill`; tests of the sequence order and the head's return.
- [ ] **Treadmill.** `TREADMILL`: the aisle's floor, lamps and seats stream rearward at the car's slide speed; test that your net speed along the car is small and forward at every point, never zero for more than a beat.
- [ ] **Foes, leap, flyby.** `kill` the monsters in front; the leap; the car's flyby with husks on it until it is gone; tests that it ends gone, in the maw.
- [ ] **Reduced motion.** No violent shake; a test.
- [ ] **Docs.** `features/opening.md` updated.

## Verify

- `pnpm vitest --run src/lib/visit src/lib/player`, `pnpm check`, `pnpm lint`, `pnpm depcruise`, then `pnpm verify`.
- By eye (owner): play the train from `X6` to the platform.

## Review

Empty until the plan is `reviewing`.
