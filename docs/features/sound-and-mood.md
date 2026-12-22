# Sound, mood and the world turning

[Documents](../README.md) · States: [atmosphere](../machines/app.md#atmosphere-the-mood-of-the-visit)

## One mood drives it

```mermaid
flowchart LR
  in["app state, stage.dive, story.beat"] --> mood["app/audio/atmosphere.ts<br/>hacking → diving → calm → uneasy → turning → angry → sheltered → hunted"]
  mood -->|atmosphere.changed| music["music: app/audio/audio-director.ts"]
  mood -->|atmosphere.changed| world["world: WORLD_MOOD"]
```

Only forward within a visit. Anything that follows the mood listens for the event; no store
subscriptions, no direct calls to the sound engine from pages.

**The audio director** (`app/audio/audio-director.ts`, [machine](../machines/app.md#ear-what-the-visit-sounds-like)) turns the
mood, the arcade spot, the chase leg and the hush into one `Config`; `directSound` applies what
moved. It replaced the `ARRANGEMENT_OF` table and the loose flags. Nodes that reach it:
`atmosphere.changed`, `opening.stood`, `city.stood`, `story.beat` (chase legs), `city.moved` (hush
off the roof). One-shots (`BEAT_SOUNDS`, `BLOW_SOUNDS`, …) stay tables in `app/audio/sound.ts`.

## Sound (`kit/audio/`)

- **All synthesised and original** (`synth.ts`). Keep it so, or record each file's source and
  licence. The old `static/*.mp3` are unused, licence unknown.
- **One song** (`theme.ts`): a four-bar tune over four chords in A. Every arrangement and jukebox track
  arranges it; the dread underneath (`score.ts`) is in A too. New music arranges it as well.
- `theme.ts`, `score.ts`, `mood.ts`, `groove.ts`, `warp.ts` are pure; `engine.ts` schedules;
  `app/audio/sound.ts` maps events to sounds.
- `band.ts` is the instruments, `mixer.ts` the desk (kick pump, ping-pong echo, gated snare,
  chorus, overdrive); `synth.ts` keeps the bed, the dread score and the room. One-off sounds are `effects.ts`: a table of what each `Effect` plays, in a file by what it is of (`effects-explosion.ts`, `-attack`, `-glitch`, `-interface`, `-arcade`, `-world`), written in the tones, bursts and beams of `primitives.ts`.
- The break-in is **drum and bass, a hacking track** (owner, 2026-12-10), 174 bpm, and has a shape
  (`BREAKIN`): intro once, then build, drop, peak, rest. The drop is the two-step (kick `[0, 10]`,
  snare `[4, 12]`, ghost snare `[7, 15]`, every-sixteenth hats) over a rolling reese bass (`bass`
  event with `reese`: two detuned saws, grittier at the peak). The open hats tap the visitor's alias
  in Morse (`hackMorse`; the alias comes on `identity.sounded` as "granted", `setAlias`). The identity
  scan does not touch it (owner, 2026-12-21): the groove plays straight on under the scan, never held back
  or restarted at "granted"; the scanner's beam (`Primitives.laser`: a rising sine sweep, a gated
  36 Hz chatter, a soft whoosh) is laid over it; `skip` leaves it with the mood. The
  chase keeps the older four-on-the-floor drop (`dropEvents`) at 136, so it no longer shares the
  break-in's beat.
- **One beat from the train to the chase** (owner, 2026-12-08): never thin it out as things
  turn. A change lands on a bar line; something worse (`DREAD`) is climbed into, held a beat of
  silence (the skip as something stirs), and hit. The dive and the arcade's door cut at once.
- Nothing out of time over a beat: no drone, strays or heartbeat in those arrangements.
- After `valgrind` it is spooky and eerie, not driving (owner, 2026-12-08).
- The train (`train.ts`, pure cues, played like the warp): the ride with brakes and screech at the
  moments `app/audio/sound.ts` passes in, and pulling out; both fade if skipped. A held sound needs
  `release`, or it dies away over its whole length.
- Starts after a gesture, terminal version only, suspends in hidden tabs; button and `audio`.

| Scene    | When                             | Arrangement                                                                           | BPM | RMS   |
| -------- | -------------------------------- | ------------------------------------------------------------------------------------- | --- | ----- |
| `groove` | Break-in, scan                   | Drum and bass: two-step, reese bass, builds and drops                                 | 174 | 0.094 |
| `warp`   | The dive                         | `groove` fading out                                                                   | 174 | —     |
| `calm`   | Train and street                 | Major bells over a light beat                                                         | 118 | 0.059 |
| `falter` | Eye stirs and notices            | Same beat in the minor, building                                                      | 118 | 0.098 |
| `arcade` | Inside FOUR NINES (`jukebox.ts`) | Chiptune, 7 takes (`use track` words reuse the claw, needle, jingle and coin effects) | 100 | 0.060 |
| `chase`  | Seen, the run, the fall          | The drop, Phrygian, no let-up                                                         | 136 | 0.094 |
| `eerie`  | Portal and safehouse             | No drums, quarter pace, glass                                                         | 100 | 0.056 |
| `horror` | `valgrind` on, and after         | No beat: choir, drone, broken box                                                     | 72  | 0.061 |

## Part briefs (drafts for the owner to edit)

One spirit (the one song in A, synthesised), a voice and an emotion per part. A part with no arrangement
of its own rides one of the table's arrangements and is told apart by its effects and ambience.

| Part                 | Emotion               | Pulse and palette                                         | Scene · trigger                              |
| -------------------- | --------------------- | --------------------------------------------------------- | -------------------------------------------- |
| Break-in             | urgency, hacking      | drum and bass, 174 bpm, reese, alias in Morse on the hats | `groove`, `warp` · hacking, diving           |
| Train in             | awe, distance         | light beat, wide major bells, brakes and screech          | `calm` · `train.ts` cues                     |
| Street               | wet, neon, unease     | `calm` under rain, thunder, passing trains                | `calm` · calm, where street                  |
| Arcade               | warm, then wrong      | chiptune, 7 takes; cabinets and rain through the glass    | `arcade` · calm, where arcade                |
| Chase                | dread, speed          | 136 bpm, Phrygian, heartbeat from signal                  | `falter` → `chase` · uneasy to angry         |
| Safehouse            | held breath           | no drums, quarter pace, glass, dread score                | `eerie` · sheltered                          |
| City                 | scale, loneliness     | ground rising (`rise.ts`), wide and sparse                | `horror` · hunted, with `city.*` events      |
| Places               | each its own          | per place: effects and ambience only, no new arrangement  | the arrangement of the mood it is visited in |
| Blackout and the end | collapse, then relief | [watcher](watcher.md)                                     | their own arrangements                       |

**After changing levels, listen and measure** (the old render script is gone). The RMS above was
measured on a render of each stage (volume 0.7, 2026-12-08).

## Locales: the bed under your feet (owner, 2026-12-15)

```mermaid
flowchart LR
  stood["opening.stood, atmosphere.changed"] --> m["app/audio/locale.ts<br/>machine"]
  m -->|onChange| room["streetRoom(locale)<br/>visit/street/street-sounds.ts"]
  room --> synth["Synth.setRoom: a bed a source,<br/>crossfaded over GLIDE"]
  arcade["arcadeRoom(spot)"] --> synth
```

- A **bed** (`kit/audio/beds/beds.ts`, machines in `machines.ts`) is a looped layer of filtered noise,
  held tones and an optional pulse, built once per source id and kept running; only its level
  moves. A bed shared by two places has one voice (`bed:<id>`), so it carries across the step.
- Something is always going: the arcade's hall, the street's tubes and crowd, the station's PA,
  the passages' muffle and drip, the roof's wind, the safehouse's hush, the city's low chord.

| Locale      | Where                                | Beds                          |
| ----------- | ------------------------------------ | ----------------------------- |
| `station`   | carriage to the stair top            | station, traffic              |
| `street`    | below the stairs, stall, door        | street, traffic               |
| `cafe`      | the espresso bar                     | street, fan, hopper           |
| `passage`   | alley and back alley                 | passage, drip, street         |
| `run`       | the chase's legs                     | street, wind                  |
| `roof`      | the train's roof, the fall           | wind                          |
| `safehouse` | sheltered                            | hush, drip                    |
| `city`      | hunted                               | towers, wind                  |
| arcade      | per spot, `arcadeRoom` (`arcade.md`) | hall, engines, leak, machines |

## Families: one sound for one kind of big thing

`kit/audio/mixer/family.ts` (pure). Every use is the family's signature, a `size` and a seeded drift of
at most 3 per cent; an effect in `EFFECT_FAMILY` gets the signature as a layer under its own voice.

| Family      | Signature                                           | Effects                               |
| ----------- | --------------------------------------------------- | ------------------------------------- |
| `explosion` | 64 Hz sine thump falling to 28, lowpass noise, roll | `blast`, `crack`, `flood`, `confetti` |
| `attack`    | rising 5 kHz noise crack, 260 Hz saw falling        | `swoop`, `grab`, `intercept`, `seen`  |
| `glitch`    | three square ticks at 1840, 920, 2760 Hz            | `error`, `traced`, `glitch`           |

- `blast` is heard on `city.blast` (nothing emits it yet: a tentacle kill or a drone blast is to);
  `glitch` as the blackout stage begins, and whenever anyone glitches in sight (`walk.felt` `tear`).
- **The first walk's nerves (owner, 2026-12-22):** `walk.felt` (`app/audio/sound.ts`): `dread` (two low notes a half-step apart, a shriek over
  them) as the man looks round; `clatter` (a scatter of rings) as you are drawn off; a `thump` (a deep sine falling from 92 to 36 Hz) for each
  step nearer, two and then three beats close behind as he comes close, a `dread` at the closest. The identity panel's flicker is `watcher.startled`.
- Rendered each, then (2026-12-15: every locale and arcade spot rms 0.05 to 0.074, big sounds peak under 0.9).

## Channel sounds

`msgIn` (two harsh rings over static, then a connect blip) as a call buzzes in, `msgOut` (falling click and a noise swipe) as it goes, `blip` at the
speaker's pitch (`kit/face/face-speakers.ts`) every few letters typed. They go `Comms` → `comms.sounded`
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
- **Ground rising is heard** (`audio/synth/rise.ts`, pure cues): the city tells `city.rose` (distance,
  rise, pan; at most 4 a second, none for a way already risen on arrival); a low 80 to 200 Hz
  grind and a short splash, louder nearer, silent past `RISE_RANGE`. `entry.ts` adds the pan.
- Not turned yet: rock and shore, eye, drones, beams.

## Thunder and passing trains (owner, 2026-12-10)

- A strike in a rainy sky (`world.lightning`, from `Rendering.setCalm`) is heard as `thunder`
  0.7 to 2.3 s later (`thunderAfter`). None under reduced motion, which has no lightning.
- A train going by the street is told once as it nears (`passBegins` → `city.trainPassed`) and
  heard crossing from its side (`passCues` in `kit/audio/synth/train-sound.ts`).
