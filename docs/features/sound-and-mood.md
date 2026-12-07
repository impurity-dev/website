# Sound, mood and the world turning

[Documents](../README.md) · States: [atmosphere](../machines/app.md#atmosphere-the-mood-of-the-visit)

## One mood drives it

```mermaid
flowchart LR
  in["app state, scene.dive, story.beat"] --> mood["app/atmosphere.ts<br/>hacking → diving → calm → uneasy → turning → angry → sheltered → hunted"]
  mood -->|atmosphere.changed| music["music: SCENE_OF"]
  mood -->|atmosphere.changed| world["world: WORLD_MOOD"]
```

Only forward within a visit. Anything that follows the mood listens for the event; no store
subscriptions, no direct calls to the sound engine from pages.

## Sound (`kit/audio/`)

- **All synthesised and original** (`synth.ts`). Keep it so, or record each file's source and
  licence. The old `static/*.mp3` are unused, licence unknown.
- **One song** (`theme.ts`): a four-bar tune over four chords in A. Every scene and jukebox track
  arranges it; the dread underneath (`score.ts`) is in A too. New music arranges it as well.
- `theme.ts`, `score.ts`, `mood.ts`, `groove.ts`, `warp.ts` are pure; `engine.ts` schedules;
  `app/sound.ts` maps events to sounds.
- Starts after a gesture, terminal version only, suspends in hidden tabs; button and `audio`.

| Scene    | When                       | Arrangement                          | RMS   |
| -------- | -------------------------- | ------------------------------------ | ----- |
| `groove` | Break-in, scan             | Minor synthwave, saw                 | 0.041 |
| `warp`   | The dive                   | `groove` fading out                  | —     |
| `calm`   | Train and street           | Major, half pace, bells              | 0.042 |
| `falter` | Eye stirs and notices      | Minor, the tune breaking off         | 0.037 |
| `arcade` | Inside IRIS (`jukebox.ts`) | Chiptune, 7 takes                    | 0.037 |
| `chase`  | Seen, the run, the fall    | Phrygian, driven                     | 0.047 |
| `eerie`  | Portal and safehouse       | No drums, quarter pace, glass        | 0.027 |
| `horror` | `valgrind` on, and after   | Locrian (the fifth a tritone), drone | 0.054 |

**After changing levels, render in an `OfflineAudioContext` and measure.** Compare within one
method: the RMS above is 20 s of each scene at volume 0.7, 2026-12-07.

## The world turning (`engine/effects/turn.ts` + `turn` chunk)

| Mood    | Look                                                    |
| ------- | ------------------------------------------------------- |
| calm    | Cyan on dark, flat still floor, nothing sways           |
| turning | A red front spreads from the tower                      |
| angry   | Moving sea, swaying structures, tentacles (the default) |

- Every `LatticeSkin` and the ocean take `setTurn`; TS and WGSL constants are tested equal.
- **Our ground stays green** (`OURS`): causeway, rising ways, paths.
- Not turned yet: rock and shore, eye, drones, beams.
