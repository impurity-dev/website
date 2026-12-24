---
status: todo
priority: 05
summary: Rebuild the run after the arcade as seven runs and seven intersections with hurled things to dodge by typing, a steadier camera, and every run brought to the reference feel.
needs: [one-kill-and-shot]
feature: features/opening.md
---

# The runs: hurled things, intersections, a steady camera

## Goal

Owner, 2026-12-21: the run down the street should be parkour and fighting: you run and dodge things hurled at you by typing, until an intersection. The camera must feel stable and parkour-like. This plan also draws the whole sequence once and names each step (a **node ID**) so the work can be walked node by node. The safehouse and causeway (`visit/later/`) stay as they are; the graph ends at `PORTAL`. Part of the split of the former plan 03 (owner, 2026-12-21: "draft the first pass on 03, feel free to segment the plan further"). Nothing was dropped; the sibling plans are listed in `docs/PLAN.md`.

## The graph

Beat names are the machine's (`docs/machines/opening.md`). IDs are this plan's handles. The mouth,
the camera and the weapon are layers that run under the whole chase, drawn after it.

```mermaid
flowchart TD
  WALK["WALK<br/>the first walk down the road<br/>two alleys, below"] --> ARCADE["ARCADE<br/>lessons, tickets, glove"] -->|"exit"| EXIT
  subgraph TURN["The turn: nothing to type"]
    EXIT["EXIT<br/>leave, 5 s"] --> STARE["STARE<br/>stare, 5 s"] --> STIR["STIR<br/>stir, 4 s"] --> NOTICE["NOTICE<br/>notice, 3.5 s"] --> SEEN["SEEN<br/>seen, 3.5 s<br/>the mouth opens"] --> TURNED["TURNED<br/>turned, 4.5 s<br/>people become husks"]
  end
  TURNED --> RUN1
  subgraph CHASE["The chase: a run, then an intersection, seven times"]
    RUN1["RUN-1<br/>street"] --> X1{"X1-CROSSING"} --> RUN2["RUN-2<br/>stall"] --> X2{"X2-STALL"} --> RUN3["RUN-3<br/>alley, quiet"] --> X3{"X3-SPLIT"} --> RUN4["RUN-4<br/>ladder, stairs, roof, quiet"] --> X4{"X4-CLIMB"} --> RUN5["RUN-5<br/>roofs: the mouth wakes on the second"] --> X5{"X5-GAP"} --> RUN6["RUN-6<br/>the wreck"] --> X6{"X6-TRAIN"} --> RUN7["RUN-7<br/>station"] --> X7{"X7-STAIRS"}
  end
  X6 --> WRECK["WRECK-*<br/>the train: flat, glass roof, slide, treadmill, leap"]
  WRECK --> X7
  X7 --> SHUT["SHUTTER-*<br/>look back, dodge, it breaks"]
  subgraph FALL["The fall: cinematic, hops by cd"]
    SHUT --> GS["GROUND-SHAKE"] --> GF["GROUND-FALL"] --> F1["FALL-DOWN<br/>looking down, legs and arms"] --> F2["FALL-HOP<br/>cd onto objects, run along them"] --> F3["FALL-MISS<br/>portals, always missed"] --> F4["FALL-MAW<br/>the vortex"]
  end
  F4 --> PORTAL["PORTAL<br/>a portal under us"]
  PORTAL --> SAFE["SAFEHOUSE<br/>later/, not in this plan"]
```

### A run (`RUN-n`, between two intersections)

```mermaid
flowchart TD
  GO["RUN-GO<br/>you run, camera steady"] --> HURL["RUN-HURL<br/>a thing is thrown at you"]
  HURL --> TELL["RUN-TELL<br/>telegraph: tag, sound, line shown"]
  TELL --> DODGE{"RUN-DODGE<br/>the word"}
  DODGE -->|"right word in time"| CLEAN["RUN-CLEAN<br/>parkour move, no cost"]
  DODGE -->|"wrong or late"| HIT["RUN-HIT<br/>signal lost, camera jolts"]
  CLEAN --> GO
  HIT --> GO
  GO --> FOE["RUN-FOE<br/>a husk comes"] --> SHOT
  SHOT --> GO
  GO -->|"the span ends"| NEAR["RUN-NEAR<br/>intersection ahead, world slows"]
```

## What each node is

### The turn

| ID       | What happens                                                                                                                             | Words    | Leaves by |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------- | -------- | --------- |
| `ARCADE` | Lessons end; `use slot` turns tickets into the sudo grant in the glove.                                                                  | arcade's | `exit`    |
| `EXIT`   | Back in the rain, doors shut behind you, the dome camera now looks at you.                                                               | `skip`   | 5 s       |
| `STARE`  | Everyone stops and faces you.                                                                                                            | none     | 5 s       |
| `STIR`   | The beacon lights; VESPER interrupts.                                                                                                    | none     | 4 s       |
| `NOTICE` | WINSLOW comes apart.                                                                                                                     | none     | 3.5 s     |
| `SEEN`   | 見 speaks; FOUR NINES' front splits and **the mouth opens and starts to gnash** (`MOUTH-opening`). Small tentacles reach from the doors. | none     | 3.5 s     |
| `TURNED` | The people turn into husks (a PID each). The mouth is already behind you, closing.                                                       | none     | 4.5 s     |

### The run

| ID          | What happens                                                                                                                                                                             | Words                   | Clock                   |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- | ----------------------- |
| `RUN-GO`    | You run the street; parkour moves (vault, leap, drop, swing, slide) are scripted along the span. Camera steady (below). The mouth gnashes behind, with explosions and dissolving things. | none                    | the span's length       |
| `RUN-HURL`  | Something is thrown from ahead or the side: a car, a crate, a drone, a husk's arm. Seeded and placed with the span.                                                                      | none                    | lead time, then the hit |
| `RUN-TELL`  | The telegraph: its tag, a sound, and the word shown at the prompt (`offersOf`).                                                                                                          | none                    | about 1.5 s             |
| `RUN-DODGE` | The visitor types the dodge word, one word for one kind of thing. Right word in the window clears it as a parkour move.                                                                  | `jump`, `duck`, `slide` | 1.5 to 2.5 s            |
| `RUN-CLEAN` | The move plays (`PARKOUR`), the mouth falls back a little.                                                                                                                               | none                    | the move's seconds      |
| `RUN-HIT`   | Wrong word or none: signal drops, the camera jolts once, the mouth gains. Never below the floor, never ends the visit.                                                                   | none                    | instant                 |
| `RUN-FOE`   | A husk comes at you. The word is shown; killing it is `SHOT-*`.                                                                                                                          | `kill`                  | window as today         |
| `RUN-NEAR`  | The intersection is in sight: the world slows, crosshairs mark each way (today's `LEG-OFFER`).                                                                                           | `cd <way>`              | none yet                |
| `X1`..`X7`  | **The intersection**: the only place a way is chosen, with `cd <way>`. The crew's way, the Watcher's lure, a prize way, as today. No choice anywhere else.                               | `cd <way>`              | 16 s, then thrown on    |

## Spec

- **Dodge words** are `jump`, `duck`, `slide`, one per kind of thrown thing. They must not collide with
  a way (`jump` is today the Watcher's lure at the last intersection: that lure is renamed) or a shell
  verb; a test fails on any collision.
- **Ways are only chosen at an intersection.** The chase's seven legs become seven runs, each ending
  at its intersection (`X1` to `X7`) with the ways, lures and prize ways it has now. Between them there
  is no `cd` choice.

- **The camera is stable** (`player/camera`, `player/feet/rush.ts`): no head bob beyond a small
  damped vertical step, roll locked except for a capped lean into a move, the lens kick eased and capped
  (`RUSH_FOV` stays but no stacking with the shot's dip), look-backs only as the cinematic. Moves are
  hand-placed (`PARKOUR`) so the eyes' path is smooth across them (monotone, as `rideGaze`).
- **The reference run (owner, 2026-12-21):** the first alley rundown, with its head tilts, is the
  feel the rest must match; the other turns and runs do not have it yet. Its numbers are the standard:
  lean into each corner (`LEAN`, the camera roll), the eyes leading into the turn (`leadOf`, `LEAD`),
  the head's turn and settle (`RUNNING`, `settle`, `TURN_ACCEL`, `MAX_TURN`), the glance at each sight,
  the lens kick. Every other way and turn (the street, the stall, the roofs, the wreck, the station,
  and the turn of the head at each intersection) is brought to those numbers: one `RUN_FEEL` table, no
  per-way values that differ without a stated reason. Reduced motion still has none of it.

- Never changes: content is never locked (`skip`, `ghost`, `blackout`, `/resume`, the prompt); no

- **Open:** the first alley rundown reference is a guess (leg 3's `shotengai`/`arches` alley, `chase-alley.ts`); the owner corrects it.
- **Open:** `jump` is today the Watcher's lure at the last intersection; the lure is renamed.

Not built: the mouth (06), the alley (07), the train (08), the shutter and fall (09).

## Built on plan 04 (visor, lock, camera)

Plan 04 is finished (owner, 2026-12-23); what it built is in `docs/features/visor.md`, `docs/features/opening.md` and
`docs/machines/watcher-and-fight.md`. Use these pieces, don't rebuild them:

- **What comes at you shows on the visor.** A hurl raises `alert.raised` (`warning`, with `at`) and comes in as a `Visor.threats` entry of `ThreatKind 'hurled'` (`Host.comes`), so it gets the edge arrow, the closing bracket, the `WARNING · INCOMING` plate and a red radar blip. `RUN-HIT` raises a `hit` (the glass flashes, the visor jolts); never build a separate jolt.
- **`RUN-FOE` is the 04 lock.** A husk coming alone is scanned and locked by pid (`FrameSystems.trackIncoming`), and `kill` turns that same lock into the attack. The lock, the head and the cursor let go together (`FrameSystems.onTarget`). A hurled thing that is shot dissolves with `Dissolve` (`engine/effects/`, `BEAM_COLOUR`), as husks do through `FightFx` `takes`.
- **`RUN-NEAR`** is the `aims` crosshairs (`WAY_AIMS`); the head stays on a lone target while a way is typed (`Chase.onTarget`).
- **The camera rules are already set.** Every look back goes through `Follow` (`player/head/easing.ts`, spring, `MAX_SWING` 4 rad/s, no flip behind, steady when overhead); a swing over about 60° slows the world (`SWING_PACE`); pitch is rate-limited like yaw (`limitedTurn`); the lens widens round a close target (`AIM_ROOM`) and must not stack with `RUSH_FOV` and the recoil dip past one cap. `RUN_FEEL` is tuned with these kept, and the snap sweep and `parallax.test.ts` stay green.
- **The visor morphs** (`data-mode`): a run with hurls is `combat`, a run without is `calm`/`wary`; nothing new needed.

## Tasks

- [ ] **Name the nodes.** `NODES` (id, beat, kind) beside the story script; a test that every `BeatId` from `leave` to `through`, every leg, every intersection and every `FALL_LEGS` leg has exactly one ID. Files: `visit/story/script/`, test beside.
- [ ] **Draw the machines.** The graph, the run, `ShotMachine` and the mouth into `docs/machines/opening.md` and `watcher-and-fight.md`.
- [ ] **Hurled things.** `visit/street/ways/hurl.ts` (pure, seeded: kind, lead, tell, word, window) and `RUN-HURL`/`RUN-TELL`/`RUN-DODGE` in `story.ts`; the dodge as a `PARKOUR` move; collision test of the words; test that every run has at least one.
- [ ] **Runs and intersections.** Split each leg into a run (hurls, foes) and its intersection (today's offer); the chase beats keep their ids.
- [ ] **Pin the reference run.** Identify the first alley rundown (the way the owner means; Claude's guess is leg 3's `shotengai`/`arches` alley, `chase-alley.ts`; correct it if wrong) and record its head, lean, lead, settle and lens numbers per stretch with a sampling test beside `walker.test.ts`: the roll and turn rate each corner reaches, and the time the head takes to settle. Output: `RUN_FEEL`.
- [ ] **Bring every other run to it.** For each way and each turn of the chase (legs 1, 2, 4, 5, 6, 7, the head's turn into each intersection, and the fall's start), apply `RUN_FEEL` (lean on every corner, lead into it, the same settle); a test sweeps every way and fails where a corner's lean, lead or settle is under the reference's by more than a tolerance, so a new way cannot ship flat. Keep the snap sweep green.
- [ ] **A steadier camera.** The camera rules above in `player/camera` and `player/feet`; tests of bob, roll and cap.
- [ ] **Hurled things dissolve** (carried from plan 04, owner 2026-12-23). A hurled thing that is shot is taken by the shot's `Dissolve` at `SHOT-dissolving`, as husks are; test beside `fight-fx.test.ts`.
- [ ] **Hurls on the visor.** Each hurl raises its `warning` toward where it comes from and is a `hurled` threat; a hit raises `hit`; tests in `frame-systems.test.ts` and the story's.
- [ ] **Reduced motion.** No hurls, `kill` still one word; a test.
- [ ] **Docs.** `features/opening.md`, `features/player.md` updated.

## Verify

- `pnpm vitest --run src/lib/visit src/lib/player`, `pnpm check`, `pnpm lint`, `pnpm depcruise`, then `pnpm verify`.
- By eye (owner): play `EXIT` to the first intersection and through every run; once under reduced motion.

## Review

Empty until the plan is `reviewing`.
