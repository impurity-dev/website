---
status: todo
priority: 13
summary: The shutter, the shaking ground, and the cinematic fall to the portal with hops, misses and the maw.
needs: [run-and-hurl]
feature: features/opening.md
---

# The shutter, the ground and the fall

## Goal

Owner, 2026-12-21: look back, dodge, the shutters break, the ground gives, and the fall is all cinematic with `cd` only to hop onto an object. Part of the split of the former plan 03 (owner, 2026-12-21: "draft the first pass on 03, feel free to segment the plan further"). Nothing was dropped; the sibling plans are listed in `docs/PLAN.md`.

## The graph

```mermaid
flowchart TD
  X7{"X7-STAIRS"} --> DOWN["SHUTTER-DOWN<br/>down the stairs to the shutters"]
  DOWN --> LOOK["SHUTTER-LOOK<br/>you look back: a thing is thrown"]
  LOOK --> DODGE{"SHUTTER-DODGE<br/>the dodge word"}
  DODGE -->|"in time"| PASS["it flies past you"]
  DODGE -->|"late"| HIT["it hits you, signal lost"]
  PASS --> BREAK["SHUTTER-BREAK<br/>it breaks the shutters, a way forward"]
  HIT --> BREAK
  BREAK --> GS["GROUND-SHAKE<br/>as you go, the ground shakes"]
  GS --> GF["GROUND-FALL<br/>it gives and you fall through"]
```

```mermaid
flowchart TD
  DOWN["FALL-DOWN<br/>you look down: your legs and arms"] --> AROUND["FALL-AROUND<br/>things fall around you"]
  AROUND --> HOP{"FALL-HOP<br/>cd an object near you"}
  HOP --> RUN["FALL-RUN<br/>you run along it, monsters on some"]
  RUN --> PORTAL{"FALL-PORTAL<br/>a portal appears at its end"}
  PORTAL -->|"misses, N times"| MISS["FALL-MISS<br/>you do not reach it, it closes or the object goes"]
  MISS --> COORDS["FALL-COORDS<br/>the crew guess your coordinates, wrong"]
  COORDS --> HOP
  PORTAL -->|"the last"| UNDER["FALL-UNDER<br/>a portal opens under you"]
  UNDER --> MAW["FALL-MAW<br/>the vortex, no sky"]
  MAW --> THROUGH["PORTAL"]
```

## What each node is

| ID              | What happens                                                                   | Words                   |
| --------------- | ------------------------------------------------------------------------------ | ----------------------- |
| `SHUTTER-DOWN`  | Down to the shutters at the end of the street.                                 | none                    |
| `SHUTTER-LOOK`  | The head turns back (cinematic): an object is hurled at you from the dark.     | none                    |
| `SHUTTER-DODGE` | The dodge word, in a window.                                                   | `jump`, `duck`, `slide` |
| `SHUTTER-BREAK` | The object breaks the shutters whether you dodged or not: a way forward opens. | none                    |
| `GROUND-SHAKE`  | You go on; the ground shakes (a capped camera shake, cracks run).              | none                    |
| `GROUND-FALL`   | The floor gives and you fall through. `MOUTH-gone`.                            | none                    |

| ID            | What happens                                                                                                                    | Words               |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| `FALL-DOWN`   | Falling, the head looks down at your legs and arms (the arms' fall pose, the boots, the wrist glow).                            | none                |
| `FALL-AROUND` | Things fall around you: cars, signs, slabs, people (`FALL_BODIES`), turning in the air.                                         | none                |
| `FALL-HOP`    | Objects pass near. `cd <object>` (a word each: `car`, `sign`, `slab`...) takes you onto one.                                    | `cd <object>`       |
| `FALL-RUN`    | You run along it, falling with it, as a cinematic run (leaps, a vault). Some carry monsters: a `kill` (once, `SHOT-*`).         | `kill`, dodge words |
| `FALL-PORTAL` | A green portal (voxel rim, shader inside) opens at the object's far end. You run for it.                                        | none                |
| `FALL-MISS`   | You never reach it: the object tips, breaks or the portal shuts a moment before. `PORTAL_MISSES` times (3).                     | none                |
| `FALL-COORDS` | Each miss, the crew's text tries to find you and is wrong (below).                                                              | none                |
| `FALL-UNDER`  | The last time they get it: a portal opens **under you** and holds.                                                              | none                |
| `FALL-MAW`    | The maw: **no sky at all**, only the dark, a **voxel vortex** spinning violently round it, and other monsters falling past you. | none                |
| `PORTAL`      | You fall into the green ring.                                                                                                   | none                |

## Spec

- **The shutter** (owner): the head turns back as a cinematic and a thrown object comes (`RUN-HURL` kind `object`, the dodge words); it breaks the shutters whichever way; the ground shakes (capped camera shake) and gives (`fall.ts`'s slab by slab, as today).
- **The fall** (owner): all cinematic, `cd` only to hop onto a nearby object (`FALL-HOP`; each object has a word and a path along it, `fallHops` in `street/fx/fall.ts`, pure and seeded), `PORTAL_MISSES` = 3 misses then the portal under you (the count and a word per object confirmed by the owner, 2026-12-21); the portal is the voxel rim with the shader inside as now. Looking down shows legs and arms (`player/body` gains a fall pose; the boots already show). `FALL_BODIES` carry monsters on some objects, and a falling monster may be killed with `kill`. **The crew's text** (`FALL_COORDS` in `script/`) tries to locate you and misses each time, closer on each miss and exact on the last; the lines are drafts and use the same speakers as now. **The maw**: the `sky` is not drawn at all (a dark void with a faint ember at the maw), a voxel vortex of cubes (`vortex`, spun hard, in the `debris` shader) rings it, and other monsters fall past, capped by `BODIES` and never nearer than `FALL_CLEAR`. Reduced motion: the vortex turns slowly, bodies still fall, hops are still typed, and no violent shake.

- Never changes: content is never locked (`skip`, `ghost`, `blackout`, `/resume`, the prompt); no
  clocks under reduced motion; a missed word never ends the visit; first person; no new résumé claims.

Not built: any change to `later/`.

## Built on plan 04 (visor, lock, camera)

Plan 04 is finished (owner, 2026-12-23); what it built is in `docs/features/visor.md`, `docs/features/opening.md` and
`docs/machines/watcher-and-fight.md`. Use these pieces, don't rebuild them:

- **`SHUTTER-LOOK` is a `Follow` look** (spring, `SWING_PACE`), and its thrown object raises `alert.raised` `warning` toward it, a `hurled` threat (plan 05). `GROUND-SHAKE` raises a `glitch` alert, the shake stays capped.
- **Falling, the head looks steeply down** (`FALL-DOWN`): `Follow`'s steep rule holds the head's turn, so the fall never spins the view; the visor's pitch ladder already reads it.
- **A falling monster killed with `kill`** is the 04 lock on a moving target (projected each frame with the camera's roll, `View.roll`), dissolving with `Dissolve`; `AIM_ROOM` widens the lens if it is close.
- **`FALL-HOP`'s `cd` targets** are `aims` crosshairs (as `WAY_AIMS`), the cursor going to the one being typed; each missed portal raises a `glitch`, and the crew's `FALL_COORDS` lines can print on the system log (`terminal.printed`, `system`).

## Tasks

- [ ] **The fall on the visor.** Hops as `aims`, misses as `glitch`, falling monsters locked and dissolved; tests in `frame-systems.test.ts` and the story's.
- [ ] **The shutter and the ground.** `SHUTTER-*` (look back, hurl, dodge, break) and `GROUND-SHAKE`/`GROUND-FALL`; tests of the shutter breaking either way and of the shake cap.
- [ ] **The fall.** `FALL-DOWN` to `FALL-UNDER`: the arms' and legs' fall pose, `fallHops`, the portal misses and `FALL_COORDS`, the maw's vortex with no sky and falling monsters; tests: exactly `PORTAL_MISSES` misses then success, every hop word answers, no sky drawn in the maw, bodies capped and clear of the eyes, the coordinates lines end exact.
- [ ] **Reduced motion.** Vortex slow, bodies fall, hops typed, no violent shake; a test.
- [ ] **Docs.** `features/opening.md`, `features/player.md` updated; `AGENTS.md` under 150 lines.

## Verify

- `pnpm vitest --run src/lib/visit src/lib/player`, `pnpm check`, `pnpm lint`, `pnpm depcruise`, then `pnpm verify`.
- By eye (owner): play `X7` to `PORTAL`; once under reduced motion.

## Review

Empty until the plan is `reviewing`.
