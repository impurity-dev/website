# The arcade (FOUR NINES)

**FOUR NINES is the résumé of a distributed-systems expert, as a small cluster you hack (owner,
2026-12-09).** Each lesson leaks one fact of the owner's onto its ticket; the tickets buy a
just-in-time grant of root (`sudo`), carried in the power glove into the chase and beyond.

[Documents](../README.md) · Spec: [TUTORIAL.md](../TUTORIAL.md) · States:
[machines/opening.md](../machines/opening.md#lessons-the-arcade)

## In the street's building

```mermaid
flowchart LR
  street["street ground, stand door"] <-->|"OUTSIDE, through the doorway"| spots["arcade spots<br/>app/world/arcade-ground.ts"]
  frame["arcadeFrame (street)"] --> set["ArcadeSet: room + screens<br/>a District of the city"]
```

- No realm of its own and no jump: you walk in and out. The room never turns.
- Room and building measures must agree (`ARCADE_ROOM`, tested). Turned into the world, never
  mirrored: the screens have writing.
- Doors are voxels that open as you come up and stay shut once you leave (`doorsShut`).
- Indoors: no rain in the room (`roof`), no drones, the head can be dragged.

## Parts

```mermaid
flowchart TD
  floor["ArcadeFloor (floor.ts)"] --> room["Explorer: spots, things<br/>place.ts, acts.ts"]
  floor --> lessons["lessons.ts: 6 puzzles + QUORUM's vote"]
  lessons -->|"a ticket each"| facts["facts.ts: a résumé fact per ticket"]
  facts -->|"use slot"| grant["acts.ts grant(): sudo in the glove"]
  floor --> tells["tells.ts"]
  room -->|"opening.acted (deed)"| world["arcade-set.ts, screens.ts"]
  room -->|"opening.stood"| sound["sounds.ts"]
  tells -->|"arcade.glimpsed"| world
```

## Words and lessons

- `acts.ts`: `use`, `take`, `play`, `inv`, pure over the `Floor` state (tokens, tray, chute,
  slot, carried, track).
- A lesson is judged by what was done in the room; done out of turn it counts.
- The attendant (VESPER, unnamed) gives `hint:` after `NUDGE_SECONDS` quiet or `STUMBLES` lines
  not understood. Never over QUORUM's vote.
- Once a step has had a hint (asked or not), its line glows at the prompt (`LessonStep.line`;
  owner, 2026-12-11). Playing only the glowing lines finishes all six (tested).
- Each lesson prints `FOUR NINES · TICKET #n · <fact>` (`facts.ts`); skipped ones too. `cat ticket`
  reads the stubs (`Floor.stubs`).

| Lesson | Read as                            | Ticket's fact (from `content/`)      |
| ------ | ---------------------------------- | ------------------------------------ |
| look   | discovery: every cabinet is a node | `profile.focus`                      |
| scores | the system's numbers               | the availability metric              |
| aisle  | one event stream                   | `distributed`: Event-driven backbone |
| quorum | consensus                          | `distributed`: Availability at scale |
| prize  | retry after the claw's first miss  | the recovery (MTTR) metric           |
| booth  | identity, then privilege           | the current role and company         |

- **The grant:** `use slot` (also `use counter`, `take prizes`, `use attendant`) turns the tickets
  in as approvals: `[NINES-PAM] access request #11408`, then `glove` + `sudo` are carried. With no
  tickets it is approved anyway; VESPER grants it at the turn if you never came. No pin.
- The glove rack (`take glove`) gives a glove with a dim lens: no grant loaded.
- Notices: the corkboard's on-call line, `.runbook` (`ls -a` at the back), DEEP STACK's
  migration note; all résumé words read from `content/` (`facts.ts`, tested).
- QUORUM's vote rehearses later challenges: a slow clock (`QUORUM_SECONDS`) that lapses as a
  skip, never a failure.

## Look, sound, secrets

- Cabinet screens: `cabinet` shader (`screens.ts`). Room sound: `kit/audio/room.ts`, mixed per
  spot. Jukebox: 7 tracks (`kit/audio/jukebox.ts`), the track held by the mood machine.
- **Tells:** seen once each, at most one while a lesson is offered, never before their lesson.
- **Hidden messages** (`hidden.ts`): each decodes from the thing itself; tests prove it does and
  that nothing says it plainly. A second look gives a `second` line.
