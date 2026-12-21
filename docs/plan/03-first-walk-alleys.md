---
status: todo
priority: 03
summary: Two new alleys on the street's first walk, before the arcade: a lamp that flickers, a figure with yellow eyes that is never named, and a WINSLOW decoy; nothing locks.
feature: features/opening.md
---

# The first walk: two alleys and a figure

## Goal

Owner, 2026-12-21: once, on the first walk down the road, the walk halts at two new alleys and a figure is barely seen. Part of the split of the former plan 03 (owner, 2026-12-21: "draft the first pass on 03, feel free to segment the plan further"). Nothing was dropped; the sibling plans are listed in `docs/PLAN.md`.

## The graph

```mermaid
flowchart TD
  START["WALK-START<br/>cd street, walking from the mouth"] --> SHOPS["WALK-SHOPS<br/>past the stall and the espresso bar"]
  SHOPS --> A1["ALLEY1-STOP<br/>the walk halts at the first new alley, after the coffee"]
  A1 --> A1F["ALLEY1-FLICKER<br/>dark, one light stuttering"]
  A1F --> A1E["ALLEY1-EYES<br/>a figure barely seen, yellow eyes"]
  A1E --> A1R["ALLEY1-RELEASE<br/>the walk goes on by itself"]
  A1R --> A2["ALLEY2-STOP<br/>halts at the next alley"]
  A2 --> A2F["ALLEY2-FLASH<br/>the light flashes"]
  A2F --> A2J["ALLEY2-JUMP<br/>it is closer, glitching"]
  A2J --> A2D["ALLEY2-DECOY<br/>WINSLOW announces the arcade"]
  A2D --> A2B["ALLEY2-LOOKBACK<br/>you look back"]
  A2B --> A2G["ALLEY2-GONE<br/>empty, the light steady on"]
  A2G --> DONE["WALK-ON<br/>to the arcade door as before"]
```

## What each node is

| ID                | What happens                                                                                                                                                                                        | Leaves by                    |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| `WALK-START`      | The first `cd street` from the mouth. Today the walk goes to its spot; the stops below are added on the way.                                                                                        | arriving                     |
| `WALK-SHOPS`      | You pass the stall and the espresso bar (the two shops) with their lives as now.                                                                                                                    | passing the second           |
| `ALLEY1-STOP`     | The walk halts at the first of the two **new alleys** (after the espresso bar; none of the old four) and the head turns to it (`look`), as the walk's own gesture.                                  | the stop's time, or any word |
| `ALLEY1-FLICKER`  | The alley is dark. One lamp far in stutters on and off; the light never reaches the mouth.                                                                                                          | 6 s or any word              |
| `ALLEY1-EYES`     | In the dark, in the flicker, a figure is barely there: a shape the lamp shows for a frame and loses, with bright yellow eyes, the same eyes as the later ones. It does not move. It is never named. | the lamp going out           |
| `ALLEY1-RELEASE`  | The eyes shut, the lamp settles low, the walk resumes.                                                                                                                                              | the walk                     |
| `ALLEY2-STOP`     | The second new alley, a little further on, is similar: the walk halts again, the head to it. This one has a light on.                                                                               | the stop's time, or any word |
| `ALLEY2-FLASH`    | The light flashes once, and the figure is in it at the back, eyes lit.                                                                                                                              | the flash                    |
| `ALLEY2-JUMP`     | On the next flash it is closer, a few steps, in glitching cubes (the `town` shader's tear), as if skipped, not walked.                                                                              | the flash                    |
| `ALLEY2-DECOY`    | WINSLOW announces the arcade (a line in the walk, `announces`-style, in his voice), and the head turns to the arcade's front to look. It plays only while no line is being typed.                   | the line ends                |
| `ALLEY2-LOOKBACK` | The head comes back to the alley on its own, now the line is over.                                                                                                                                  | the head returns             |
| `ALLEY2-GONE`     | Nobody there. The light is on, steady, the alley empty and ordinary. The stall's and bar's talk and `ls` go on as before.                                                                           | the walk                     |
| `WALK-ON`         | The walk continues to the arcade's door; it never repeats on a later pass (once per visit).                                                                                                         | arriving                     |

## Spec

- **The first walk's rules** (owner, 2026-12-21): the stops are a scripted beat of the street (`StreetSet`'s
  alleys, `buildings/side-alleys.ts`, and the walk's `Explorer` path), a machine
  of its own (`WalkMachine`, `WalkState` classes), moved by the walker passing a mark and by time; each
  stop ends by itself or on any typed word, so nothing is locked. It plays once per visit. It uses
  a seeded timing, no random. **Two new alleys** are added to the street after the espresso bar (`ALLEYS` gains two, with their
  own seeds), past the old four's stretch or among them without moving any: what the street grew
  by is added past an old end and the first stretch's buildings keep their seed (`WIDER`, tested), so the
  ways laid among them stay true; the clearance, closed-street and crowd tests cover them. The figure's
  **bright yellow eyes are an exception, only here**: they are a separate `WATCH_EYES` material for these two alleys and
  do not change `Watching` (the eyes of the dark alley and the chase stay pale, never red while calm);
  they are there to foreshadow that you are already being watched. The figure is **never named, never
  drawn red, never moves while the head is on it**; it only ever changes while the head is turned away
  or the light is out. The decoy is WINSLOW announcing the arcade: his line, with the head turned to the arcade by a
  gesture cue (`player/head/cues.ts`, the way the conductor's lines turn it); the look back is the head's own return when it ends, not a command. His line is a draft, with no new résumé claim. Under reduced motion: no flicker (a steady dim lamp), no glitch
  (the figure is simply there, then gone as the head turns away), the announcement is heard and the head not turned. Mirrored shader
  numbers are tested equal.

- Never changes: content is never locked (`skip`, `ghost`, `blackout`, `/resume`, the prompt); no

Not built: any change to `later/`; the chase after the arcade (plans 04 to 09).

## Tasks

- [ ] **Two new alleys.** Add two alleys after the espresso bar to `ALLEYS` (`buildings/side-alleys.ts`), their buildings' seeds and carves; tests that the old four and the first stretch keep their cubes, that the alleys are roofed dead ends off every walked way, and that the closed-street ray cast and clearance still pass.
- [ ] **The first walk.** `visit/street/folk/walk.ts` (`WalkMachine`, `WalkState`, the marks of both stops) and a test that it plays once, never locks (any word ends a stop), and cannot run before the arcade or after `leave`.
- [ ] **The figure.** A figure and its bright yellow eyes in the two new alleys only (`WATCH_EYES`, its own material; `Watching` and `ALLEY_DOOR` stay pale); tests that no other alley uses it, that it is never red, and that the figure never moves while in view of the head (`inView`).
- [ ] **The flicker and the flash.** A seeded light schedule for each alley in `lights.ts`/`street-lamps.ts`; tests of its timing and that the second alley ends lit and steady.
- [ ] **The jump.** A glitch of the figure's cubes in the `town` shader, numbers mirrored and tested; reduced motion a cut.
- [ ] **The decoy and the look back.** WINSLOW's arcade announcement as a line of the walk and its cue row in `player/head/cues.ts`; the head's return through `glance.ts`; tests that it never plays over a typed line, always returns the head, and that the figure is gone, the light steady, when the head is back.
- [ ] **Docs and captures.** `features/opening.md` (the Street's dark-alley paragraph); captures of both stops at 1600x900 and 390x780.
- [ ] **Reduced motion.** No flicker (a steady dim lamp), no glitch, the announcement heard and the head not turned; a test.

## Verify

- `pnpm vitest --run src/lib/visit/street`, `pnpm check`, `pnpm lint`, `pnpm depcruise`, then `pnpm verify`.
- Captures at 1600x900 and 390x780 (`chrome-headless-shell --mute-audio`, from `pnpm build` + `pnpm preview`): both stops.
- By eye (owner): walk the street once; once under reduced motion.

## Review

Empty until the plan is `reviewing`.
