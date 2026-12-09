# The arcade (IRIS)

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
- A rack of power gloves on the counter (`take glove`): used in the chase.
- Each lesson prints a ticket; tickets buy a pin (`Pocket.svelte` shows them).
- QUORUM's vote rehearses later challenges: a slow clock (`QUORUM_SECONDS`) that lapses as a
  skip, never a failure.

## Look, sound, secrets

- Cabinet screens: `cabinet` shader (`screens.ts`). Room sound: `kit/audio/room.ts`, mixed per
  spot. Jukebox: 7 tracks (`kit/audio/jukebox.ts`), the track held by the mood machine.
- **Tells:** seen once each, at most one while a lesson is offered, never before their lesson.
- **Hidden messages** (`hidden.ts`): each decodes from the thing itself; tests prove it does and
  that nothing says it plainly. A second look gives a `second` line.
