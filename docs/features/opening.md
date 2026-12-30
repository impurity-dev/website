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
  beat -->|StoryFact| pub["app/game/publish.ts"] --> ev["opening.* events"] --> term["terminal, world, sound"]
```

- `visit/story/story.ts` (pure) is a state per beat; words in `script.ts`. The chase and the fall (a run in hand, the fights, quick-time events) are `chase.ts`, which reaches the story only through a `ChaseHost`; the crew's tips are `tips.ts`; the tables the two read are `lines.ts`.
- It tells, and is never read for positions. A world built late asks `opening.where`. The
  snapshot holds only what screens show.
- `Comms.svelte` is the crew channel: calls only. **No command buttons** (owner, 2026-12-11):
  what to type is on offer over the prompt (`offersOf` in `story/offers.ts`,
  [shell](shell.md#offers)), the arcade's hints and QUORUM's phrase too.

- A place has a `root` in the machine's tree (`/mnt/street`, `/mnt/street/arcade`): `pwd` and
  the prompt (`StorySnapshot.cwd`) say it, and `cd`/`ls`/`cat` take its full paths.

## Break-in (`visit/breakin/`)

- An old tube monitor alone in the dark (no desk, keyboard or mug; owner, 2026-12-06).
- **WINSLOW**, the recruiting suite's AI butler (`kit/butler`, one icon everywhere), talks them
  in; the eye corrupts him more at each beat (`corruptionOf`: portrait tears, red flickers), and as
  his last line at `notice` types he comes apart (`dyingOf`) to a flat line. From `seen` on the
  Watcher speaks (`見`, not named until the safehouse), and WINSLOW is gone (owner, 2026-12-09).
- Real-looking commands, a state per stage (`intrusion.ts`). Enter runs the offered line, Tab
  fills it. `typewriter.ts` types what is run for you.
- The identity scan plays on the monitor's glass; its red part runs about six seconds to "granted" when
  nothing is held behind it (the wait on the world's loads still shows as PROCESSING CAPTURE). The way in (owner, 2026-12-08): text, waves,
  squares (`dive.ts`, 2D), then the doors' voxel tunnel (`WARP_IN`, `Traveller.warpIn`), out of
  whose light the world is built round you (`engine/effects/build.ts` + `build` chunk). The opening
  starts as the tunnel does. With less motion: a fade from white.
- No skip buttons: typed words always work, and [the admin map](admin.md) jumps to any beat.

## The parts

| Doc                                 | Holds                                                         |
| ----------------------------------- | ------------------------------------------------------------- |
| [opening-street](opening-street.md) | The street, the first walk, the people turning, the processes |
| [opening-chase](opening-chase.md)   | The shot, the visor, runs, hurls, the legs and the wreck      |
| [opening-fights](opening-fights.md) | Fights, the alley and the moments of a leg                    |
| [opening-ride](opening-ride.md)     | The ride in on the train                                      |
| [opening-later](opening-later.md)   | After the chase: the crew, push and pull                      |
| [opening-fall](opening-fall.md)     | Behind the shutter and the fall                               |
