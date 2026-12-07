# The opening

[Documents](../README.md) · Spec: [TUTORIAL.md](../TUTORIAL.md) · Beats:
[machines/opening.md](../machines/opening.md) · Arcade: [arcade.md](arcade.md)

**The visitor is a recruiter** breaking in to reach a candidate who answers none.

```mermaid
flowchart LR
  breakin["break-in"] --> scan["scan"] --> dive["dive + build"] --> train["train"] --> street["street + arcade"] --> turn["turn"] --> chase["chase"] --> fall["fall"] --> portal["portal"] --> safe["safehouse"] --> run["causeway"] --> city["harbour"]
```

## Never lock content

- `skip tutorial` goes to the harbour from anywhere. A bare `skip` jumps a part
  ([diagram](../machines/opening.md#story-skipping)).
- Harmless commands always work, waiting beats time out, you cannot be traced, the Watcher's
  clock is paused.
- No clocks under reduced motion.

## How the story talks

```mermaid
flowchart LR
  input["typed line"] --> place["the place (kit/explore)"] -->|no use for it| beat["the beat (story.ts)"]
  beat -->|StoryFact| pub["app/publish.ts"] --> ev["opening.* events"] --> term["terminal, world, sound"]
```

- `visit/story/story.ts` (pure) is a state per beat; words in `script.ts`.
- It tells, and is never read for positions. A world built late asks `opening.where`. The
  snapshot holds only what screens show.
- `Comms.svelte` is the crew channel; its button sends `shell.run`.

- A place has a `root` in the machine's tree (`/mnt/street`, `/mnt/street/arcade`): `pwd` and
  the prompt (`StorySnapshot.cwd`) say it, and `cd`/`ls`/`cat` take its full paths.

## Break-in (`visit/breakin/`)

- An old tube monitor alone in the dark (no desk, keyboard or mug; owner, 2026-12-06).
- **WINSLOW**, the recruiting suite's AI butler (`kit/butler`, one icon everywhere), talks them
  in; at `notice` he is `overrun` (red, glitching).
- Real-looking commands, a state per stage (`intrusion.ts`). Enter runs the offered line, Tab
  fills it. `typewriter.ts` types what is run for you.
- The identity scan plays on the monitor's glass; the dive (`dive.ts`) ends in white, then the
  world is built round you (`engine/effects/build.ts` + `build` chunk).
- Skip buttons show only with `PUBLIC_SKIP_BUTTONS=true` (`core/skips.ts`); typed words always work.

## Street (`visit/street/`)

| File                                                                 | Holds                                         |
| -------------------------------------------------------------------- | --------------------------------------------- |
| `train.ts`, `station.ts`                                             | The ride in and the station IRIS-MAE          |
| `layout`, `buildings`, `furniture`, `signs`, `street.ts`, `cubes.ts` | The cubes                                     |
| `stands.ts`                                                          | Where you stand, the ways, what you look at   |
| `roam.ts`                                                            | The place to explore                          |
| `marks.ts`                                                           | What the story has done to it, pure per beat  |
| `alive.ts` + `alive` chunk                                           | The city waking (numbers tested equal)        |
| `quarter.ts`, `chase.ts`, `lash.ts`                                  | The five chase legs                           |
| `fall.ts`, `rift.ts`                                                 | The fall's quick-time events and the portal   |
| `world.ts` (`StreetSet`)                                             | Draws it, holds the clocks; a city `District` |

- The street is closed: no sight line out (tested by ray casts).
- Foreshadowing stays subtle; a test forbids naming the Watcher there.
- Signs never flicker once the story has changed them.
- Behind you the street falls away a stretch at a time, never under you.
- By the narrow ways behind the row buildings barely sway (`WAYS`, mirrored in the shader), and
  no rain falls under the shotengai's roof.
- The chase: each leg offers ways, arcade prizes open more; dawdling gets you struck (signal
  only, never below the floor).
- Portal: voxel rim, shader inside (owner, 2026-12-05).

## After (`visit/later/`)

**Kept as it was until redone.** The crew (VESPER, ORIN) rescue you to THE LEAK (not a `cd`
destination), drill you on evading the Watcher (practice costs nothing), then `valgrind` finds
you and you run the causeway (`shore.ts`) to the harbour. Outside the city you only ever stand
and walk on ground. The `round` drill's meter is in `Comms.svelte`, on `kit/stealth`'s sweep.
