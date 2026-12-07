# The arcade (IRIS)

[Documents](../README.md) · Spec: [TUTORIAL.md](../TUTORIAL.md) · States:
[machines/opening.md](../machines/opening.md#lessons-the-arcade)

```mermaid
flowchart TD
  floor["ArcadeFloor (floor.ts)"] --> room["Explorer: spots, things<br/>place.ts, acts.ts"]
  floor --> lessons["lessons.ts: 6 puzzles + QUORUM's vote"]
  floor --> tells["tells.ts"]
  room -->|"opening.acted (deed)"| world["arcade-realm, screens.ts"]
  room -->|"opening.stood"| sound["sounds.ts"]
  tells -->|"arcade.glimpsed"| world
```

## Words and lessons

- `acts.ts`: `use`, `take`, `play`, `inv`, pure over the `Floor` state (tokens, tray, chute,
  slot, carried, track).
- A lesson is judged by what was done in the room; done out of turn it counts.
- The attendant (VESPER, unnamed) gives `hint:` after `NUDGE_SECONDS` quiet or `STUMBLES` lines
  not understood. Never over QUORUM's vote.
- Each lesson prints a ticket; tickets buy a pin (`Pocket.svelte` shows them).
- QUORUM's vote rehearses later challenges: a slow clock (`QUORUM_SECONDS`) that lapses as a
  skip, never a failure.

## Look, sound, secrets

- Cabinet screens: `cabinet` shader (`screens.ts`). Room sound: `kit/audio/room.ts`, mixed per
  spot. Jukebox: 7 tracks (`kit/audio/jukebox.ts`), the track held by the mood machine.
- **Tells:** seen once each, at most one while a lesson is offered, never before their lesson.
- **Hidden messages** (`hidden.ts`): each decodes from the thing itself; tests prove it does and
  that nothing says it plainly. A second look gives a `second` line.
