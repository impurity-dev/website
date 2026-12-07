# Sound, mood and the world turning

[Documents](../README.md) · States: [atmosphere](../machines/app.md#atmosphere-the-mood-of-the-visit)

## One mood drives it

```mermaid
flowchart LR
  in["app state, scene.dive, story.beat"] --> mood["app/atmosphere.ts<br/>hacking → diving → calm → uneasy → turning → angry"]
  mood -->|atmosphere.changed| music["music: SCENE_OF"]
  mood -->|atmosphere.changed| world["world: WORLD_MOOD"]
```

Only forward within a visit. Anything that follows the mood listens for the event; no store
subscriptions, no direct calls to the sound engine from pages.

## Sound (`kit/audio/`)

- **All synthesised and original** (`synth.ts`). Keep it so, or record each file's source and
  licence. The old `static/*.mp3` are unused, licence unknown.
- `score.ts`, `mood.ts`, `groove.ts`, `warp.ts` are pure; `engine.ts` schedules; `app/sound.ts`
  maps events to sounds.
- Starts after a gesture, terminal version only, suspends in hidden tabs; button and `audio`.

| Scene    | When                     | RMS   |
| -------- | ------------------------ | ----- |
| `groove` | Break-in, scan (no rain) | 0.039 |
| `warp`   | The dive (fades out)     | 0.016 |
| `calm`   | The calm city            | 0.041 |
| `falter` | Eye stirs and notices    | 0.036 |
| `eerie`  | Once seen                | 0.056 |

**After changing levels, render in an `OfflineAudioContext` and measure.** Compare within one
method: on 2026-12-04 calm read 0.061, jukebox tracks 0.034–0.062, the arcade room 0.006.

## The world turning (`engine/effects/turn.ts` + `turn` chunk)

| Mood    | Look                                                    |
| ------- | ------------------------------------------------------- |
| calm    | Cyan on dark, flat still floor, nothing sways           |
| turning | A red front spreads from the tower                      |
| angry   | Moving sea, swaying structures, tentacles (the default) |

- Every `LatticeSkin` and the ocean take `setTurn`; TS and WGSL constants are tested equal.
- **Our ground stays green** (`OURS`): causeway, rising ways, paths.
- Not turned yet: rock and shore, eye, drones, beams.
