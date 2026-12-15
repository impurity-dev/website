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
- `band.ts` is the instruments, `mixer.ts` the desk (kick pump, ping-pong echo, gated snare,
  chorus, overdrive); `synth.ts` keeps effects, rain, the dread score and the room.
- The break-in has a shape (`BREAKIN`): intro once, then build, drop, peak, rest. The identity
  scan holds it back; "granted" drops it on the next bar. The chase is the same drop again.
- **One beat from the break-in to the chase** (owner, 2026-12-08): never thin it out as things
  turn. A change lands on a bar line; something worse (`DREAD`) is climbed into, held a beat of
  silence (the skip as something stirs), and hit. The dive and the arcade's door cut at once.
- Nothing out of time over a beat: no drone, strays or heartbeat in those scenes.
- After `valgrind` it is spooky and eerie, not driving (owner, 2026-12-08).
- The train (`train.ts`, pure cues, played like the warp): the ride with brakes and screech at the
  moments `app/sound.ts` passes in, and pulling out; both fade if skipped. A held sound needs
  `release`, or it dies away over its whole length.
- Starts after a gesture, terminal version only, suspends in hidden tabs; button and `audio`.

| Scene    | When                             | Arrangement                                                                           | BPM | RMS   |
| -------- | -------------------------------- | ------------------------------------------------------------------------------------- | --- | ----- |
| `groove` | Break-in, scan                   | Dark synthwave, builds and drops                                                      | 118 | 0.094 |
| `warp`   | The dive                         | `groove` fading out                                                                   | 118 | —     |
| `calm`   | Train and street                 | Major bells over a light beat                                                         | 118 | 0.059 |
| `falter` | Eye stirs and notices            | Same beat in the minor, building                                                      | 118 | 0.098 |
| `arcade` | Inside FOUR NINES (`jukebox.ts`) | Chiptune, 7 takes (`use track` words reuse the claw, needle, jingle and coin effects) | 100 | 0.049 |
| `chase`  | Seen, the run, the fall          | The drop, Phrygian, no let-up                                                         | 136 | 0.094 |
| `eerie`  | Portal and safehouse             | No drums, quarter pace, glass                                                         | 100 | 0.056 |
| `horror` | `valgrind` on, and after         | No beat: choir, drone, broken box                                                     | 72  | 0.061 |

**After changing levels, render and measure:** `node scripts/render-audio.mjs <outdir>` writes a
WAV a stage and prints RMS and peak. The RMS above is its output (volume 0.7, 2026-12-08).

## Channel sounds

`msgIn` (two harsh rings over static, then a connect blip) as a call buzzes in, `msgOut` (falling click and a noise swipe) as it goes, `blip` at the
speaker's pitch (`kit/face/speakers.ts`) every few letters typed. They go `Comms` → `comms.sounded`
→ `directSound`, so mute and volume apply. `ambush.said` still plays `comm`.

## The world turning (`engine/effects/turn.ts` + `turn` chunk)

| Mood    | Look                                                    |
| ------- | ------------------------------------------------------- |
| calm    | Cyan on dark, flat still floor, nothing sways           |
| turning | A red front spreads from the tower                      |
| angry   | Moving sea, swaying structures, tentacles (the default) |

- Every `LatticeSkin` and the ocean take `setTurn`; TS and WGSL constants are tested equal.
- **Our ground keeps our light** (`OURS`, warm white): causeway, rising ways, paths. It does not
  turn; see the three owners of colour in [rendering](rendering.md#three-owners-of-colour).
- **Ground rising is heard** (`audio/rise.ts`, pure cues): the city tells `city.rose` (distance,
  rise, pan; at most 4 a second, none for a way already risen on arrival); a low 80 to 200 Hz
  grind and a short splash, louder nearer, silent past `RISE_RANGE`. `entry.ts` adds the pan.
- Not turned yet: rock and shore, eye, drones, beams.

## Thunder and passing trains (owner, 2026-12-10)

- A strike in a rainy sky (`world.lightning`, from `Rendering.setCalm`) is heard as `thunder`
  0.7 to 2.3 s later (`thunderAfter`). None under reduced motion, which has no lightning.
- A train going by the street is told once as it nears (`passBegins` → `city.trainPassed`) and
  heard crossing from its side (`passCues` in `kit/audio/train.ts`).
