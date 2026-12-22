---
status: inprogress
priority: 03
summary: Arcade people who now and then look at you with yellow eyes and glitch back (WINSLOW calls it a bug); two new alleys on the street's first walk, before the arcade: a lamp that flickers, a figure with yellow eyes that is never named, and a WINSLOW decoy; nothing locks.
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

### The arcade people's looks (`LOOK-*`, a layer under the walk)

Owner, 2026-12-21: now and then one of the arcade people looks at you with yellow eyes, then glitches
back to normal, and WINSLOW says it is odd.

```mermaid
stateDiagram-v2
  [*] --> normal
  normal --> turning : a seeded gap passes, a person is in view
  turning --> staring : the head turns to you
  staring --> glitching : the stare's time
  glitching --> normal : back to ordinary eyes
  glitching --> noticed : WINSLOW saw it, first time only
  noticed --> normal : his line ends
```

## What each node is

| ID                | What happens                                                                                                                                                                                           | Leaves by                    |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------- |
| `WALK-START`      | The first `cd street` from the mouth. Today the walk goes to its spot; the stops below are added on the way.                                                                                           | arriving                     |
| `WALK-SHOPS`      | You pass the stall and the espresso bar (the two shops) with their lives as now.                                                                                                                       | passing the second           |
| `ALLEY1-STOP`     | The walk halts at the first of the two **new alleys** (after the espresso bar; none of the old four) and the head turns to it (`look`), as the walk's own gesture.                                     | the stop's time, or any word |
| `ALLEY1-FLICKER`  | The alley is dark. One lamp far in stutters on and off; the light never reaches the mouth.                                                                                                             | 6 s or any word              |
| `ALLEY1-EYES`     | In the dark, in the flicker, a figure is barely there: a shape the lamp shows for a frame and loses, with bright yellow eyes, the same eyes as the later ones. It does not move. It is never named.    | the lamp going out           |
| `ALLEY1-RELEASE`  | The eyes shut, the lamp settles low, the walk resumes.                                                                                                                                                 | the walk                     |
| `ALLEY2-STOP`     | The second new alley, a little further on, is similar: the walk halts again, the head to it. This one has a light on.                                                                                  | the stop's time, or any word |
| `ALLEY2-FLASH`    | The light flashes once, and the figure is in it at the back, eyes lit.                                                                                                                                 | the flash                    |
| `ALLEY2-JUMP`     | On the next flash it is closer, a few steps, in glitching cubes (the `town` shader's tear), as if skipped, not walked.                                                                                 | the flash                    |
| `ALLEY2-DECOY`    | WINSLOW announces the arcade (a line in the walk, `announces`-style, in his voice), and the head turns to the arcade's front to look. It plays only while no line is being typed.                      | the line ends                |
| `ALLEY2-LOOKBACK` | The head comes back to the alley on its own, now the line is over.                                                                                                                                     | the head returns             |
| `ALLEY2-GONE`     | Nobody there. The light is on, steady, the alley empty and ordinary. The stall's and bar's talk and `ls` go on as before.                                                                              | the walk                     |
| `LOOK-TURN`       | Now and then (a seeded gap, a few times a visit, never two at once) one **arcade person** (a `FOLK` from the crowd by the arcade's front, the street's `people.ts`) stops and turns their head to you. | the stare's time             |
| `LOOK-STARE`      | Their eyes light the same bright yellow as the figure's (`WATCH_EYES`). They do not move while the head is on them.                                                                                    | the stare's time             |
| `LOOK-GLITCH`     | They tear in glitching cubes (the `town` shader's tear, as `ALLEY2-JUMP`) and are back to a normal person: pale eyes, facing as before, going on with their life.                                      | the tear                     |
| `LOOK-ODD`        | If WINSLOW's view has it (the first look the head is on), he says a draft line in his voice: "That's odd. Must be a bug." Never twice, never over a typed line; the rest of the looks pass unremarked. | the line ends                |
| `WALK-ON`         | The walk continues to the arcade's door; it never repeats on a later pass (once per visit).                                                                                                            | arriving                     |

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

- **The arcade people's looks** (owner, 2026-12-21): a layer of the street (`folk/looks.ts`, a `LookMachine`
  of `LookState` classes), seeded like the walk, running from the first walk to the arcade's door and
  once per visit's stretch, not after `SEEN` (there the husks take over). One person at a time, chosen
  from those near the arcade and in the head's view; the gap, the person and the stare's time come from
  the seed. The yellow eyes reuse `WATCH_EYES` (this extends the exception to the arcade people and
  stays out of `Watching`); they are never red, and the person never moves while the head is on them.
  The glitch is the `ALLEY2-JUMP` tear, back to ordinary eyes, a short, seeded time. WINSLOW's "that's
  odd, must be a bug" is a draft line for the **first** look he can see, with no new résumé claim
  and never over a typed line; nothing locks and any typed word still works. It must not break the
  figure's rule: a look never plays in view of the alleys' stops. Under reduced motion: a steady
  yellow glance with no tear, a cut back to normal, the line still said. Mirrored shader numbers
  tested equal.

- Never changes: content is never locked (`skip`, `ghost`, `blackout`, `/resume`, the prompt); no

Not built: any change to `later/`; the chase after the arcade (plans 04 to 09).

## Tasks

- [x] **Two new alleys.** Add two alleys after the espresso bar to `ALLEYS` (`buildings/side-alleys.ts`), their buildings' seeds and carves; tests that the old four and the first stretch keep their cubes, that the alleys are roofed dead ends off every walked way, and that the closed-street ray cast and clearance still pass.
- [x] **The first walk.** `visit/street/folk/walk.ts` (`WalkMachine`, `WalkState`, the marks of both stops) and a test that it plays once, never locks (any word ends a stop), and cannot run before the arcade or after `leave`.
- [x] **The figure.** A figure and its bright yellow eyes in the two new alleys only (`WATCH_EYES`, its own material; `Watching` and `ALLEY_DOOR` stay pale); tests that no other alley uses it, that it is never red, and that the figure never moves while in view of the head (`inView`).
- [x] **The flicker and the flash.** A seeded light schedule for each alley in `lights.ts`/`street-lamps.ts`; tests of its timing and that the second alley ends lit and steady.
- [x] **The jump.** A glitch of the figure's cubes in the `town` shader, numbers mirrored and tested; reduced motion a cut.
- [x] **The decoy and the look back.** WINSLOW's arcade announcement as a line of the walk and its cue row in `player/head/cues.ts`; the head's return through `glance.ts`; tests that it never plays over a typed line, always returns the head, and that the figure is gone, the light steady, when the head is back.
- [x] **The looks.** `visit/street/folk/looks.ts` (`LookMachine`, `LookState`): seeded gap, person and stare; yellow eyes on one arcade person, the glitch back to normal; tests that it is seeded, one at a time, never during an alley stop or after `SEEN`, never red, and that the person ends as they began.
- [x] **WINSLOW sees it.** His draft line ("That's odd. Must be a bug.") on the first look in view, a row in the walk's lines; tests that it plays once, never over a typed line, and that the looks go on silent after.
- [ ] **Docs and captures.** (docs done in `features/opening.md`, `machines/opening.md`, `movement.md`; **captures not taken**: headless WebGPU here draws the 3D black, at `HEAD` too) `features/opening.md` (the Street's dark-alley paragraph); captures of both stops and of a look mid-stare and mid-glitch at 1600x900 and 390x780.
- [x] **Reduced motion.** No flicker (a steady dim lamp), no glitch (also in the looks: a steady yellow glance, a cut back), the announcement heard and the head not turned; a test.

## Verify

- `pnpm vitest --run src/lib/visit/street`, `pnpm check`, `pnpm lint`, `pnpm depcruise`, then `pnpm verify`.
- Captures at 1600x900 and 390x780 (`chrome-headless-shell --mute-audio`, from `pnpm build` + `pnpm preview`): both stops.
- By eye (owner): walk the street once; once under reduced motion.

## Review

Empty until the plan is `reviewing`.
