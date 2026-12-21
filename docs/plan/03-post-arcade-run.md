---
status: todo
priority: 3
summary: Seed the street's two alleys before the arcade, then rebuild the run after it as a cinematic parkour chase, with the mouth gnashing after you, one-word kills that charge, shoot and dissolve, a steadier camera, hurled things to dodge, and the old way choices kept only at intersections.
feature: features/opening.md
---

# The run after the arcade: chased, parkour, one-word kills

## Goal

Owner, 2026-12-21: the mouth that opens over the arcade should gnash after you the whole way, with
small explosions and things dissolving as it closes in, and tentacles from the arcade that you only
see by looking back, as a cinematic. The run down the street should be parkour and fighting: you run
and dodge things hurled at you by typing, until an intersection. What you attack dissolves into the
colour of your arm's laser (a new dissolve shader), in a cinematic attack: charge up, shoot, dissolve,
recoil and recharge, with the charge shown in the centre of the screen. The camera must feel stable
and parkour-like. **Killing is always one command, not three** (for now).

This plan also draws the whole sequence once and names each step (a **node ID**, "fix `RUN-HURL`")
so the work can be walked node by node. The safehouse and causeway (`visit/later/`) stay as they are;
the graph ends at `PORTAL`.

## The graph

Beat names are the machine's (`docs/machines/opening.md`). IDs are this plan's handles. The mouth,
the camera and the weapon are layers that run under the whole chase, drawn after it.

```mermaid
flowchart TD
  WALK["WALK<br/>the first walk down the road<br/>two alleys, below"] --> ARCADE["ARCADE<br/>lessons, tickets, glove"] -->|"exit"| EXIT
  subgraph TURN["The turn: nothing to type"]
    EXIT["EXIT<br/>leave, 5 s"] --> STARE["STARE<br/>stare, 5 s"] --> STIR["STIR<br/>stir, 4 s"] --> NOTICE["NOTICE<br/>notice, 3.5 s"] --> SEEN["SEEN<br/>seen, 3.5 s<br/>the mouth opens"] --> TURNED["TURNED<br/>turned, 4.5 s<br/>people become husks"]
  end
  TURNED --> RUN1
  subgraph CHASE["The chase: a run, then an intersection, seven times"]
    RUN1["RUN-1<br/>street"] --> X1{"X1-CROSSING"} --> RUN2["RUN-2<br/>stall"] --> X2{"X2-STALL"} --> RUN3["RUN-3<br/>alley, quiet"] --> X3{"X3-SPLIT"} --> RUN4["RUN-4<br/>ladder, stairs, roof, quiet"] --> X4{"X4-CLIMB"} --> RUN5["RUN-5<br/>roofs: the mouth wakes on the second"] --> X5{"X5-GAP"} --> RUN6["RUN-6<br/>the wreck"] --> X6{"X6-TRAIN"} --> RUN7["RUN-7<br/>station"] --> X7{"X7-STAIRS"}
  end
  X6 --> WRECK["WRECK-*<br/>the train: flat, glass roof, slide, treadmill, leap"]
  WRECK --> X7
  X7 --> SHUT["SHUTTER-*<br/>look back, dodge, it breaks"]
  subgraph FALL["The fall: cinematic, hops by cd"]
    SHUT --> GS["GROUND-SHAKE"] --> GF["GROUND-FALL"] --> F1["FALL-DOWN<br/>looking down, legs and arms"] --> F2["FALL-HOP<br/>cd onto objects, run along them"] --> F3["FALL-MISS<br/>portals, always missed"] --> F4["FALL-MAW<br/>the vortex"]
  end
  F4 --> PORTAL["PORTAL<br/>a portal under us"]
  PORTAL --> SAFE["SAFEHOUSE<br/>later/, not in this plan"]
```

### The first walk (`WALK`, before the arcade)

Owner, 2026-12-21. Once, on the first walk down the road, nothing here asks for a word and nothing
locks: any typed word walks on.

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

### A run (`RUN-n`, between two intersections)

```mermaid
flowchart TD
  GO["RUN-GO<br/>you run, camera steady"] --> HURL["RUN-HURL<br/>a thing is thrown at you"]
  HURL --> TELL["RUN-TELL<br/>telegraph: tag, sound, line shown"]
  TELL --> DODGE{"RUN-DODGE<br/>the word"}
  DODGE -->|"right word in time"| CLEAN["RUN-CLEAN<br/>parkour move, no cost"]
  DODGE -->|"wrong or late"| HIT["RUN-HIT<br/>signal lost, camera jolts"]
  CLEAN --> GO
  HIT --> GO
  GO --> FOE["RUN-FOE<br/>a husk comes"] --> SHOT
  SHOT --> GO
  GO -->|"the span ends"| NEAR["RUN-NEAR<br/>intersection ahead, world slows"]
```

### The attack (`SHOT-*`, one machine, `ShotMachine`)

```mermaid
stateDiagram-v2
  [*] --> idle
  idle --> charging : kill typed, a target in reach
  charging --> firing : charge full
  firing --> dissolving : the beam lands
  dissolving --> recoiling : the target is gone
  recoiling --> recharging : the arm settles
  recharging --> idle : charged
  charging --> idle : target gone (cd, evaded)
```

### The pursuit (`MOUTH-*`, a layer under every node from `SEEN` to `GROUND-FALL`)

```mermaid
stateDiagram-v2
  [*] --> shut
  shut --> opening : SEEN
  opening --> gnashing : jaws apart
  gnashing --> gaining : each run
  gaining --> gnashing : you gain a stretch (a kill, a clean dodge)
  gaining --> lookback : once a leg, at a set moment
  lookback --> gnashing : the head returns
  gnashing --> hidden : RUN-3 begins (the alley)
  hidden --> returning : the second roof is reached
  returning --> gnashing : the first bite
  gnashing --> gone : GROUND-FALL (the fall takes over)
```

## What each node is

### The first walk

| ID                | What happens                                                                                                                                                                                        | Leaves by                    |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| `WALK-START`      | The first `cd street` from the mouth. Today the walk goes to its spot; the stops below are added on the way.                                                                                        | arriving                     |
| `WALK-SHOPS`      | You pass the stall and the espresso bar (the two shops) with their lives as now.                                                                                                                    | passing the second           |
| `ALLEY1-STOP`     | The walk halts at the first of the two **new alleys** (after the espresso bar; none of the old four) and the head turns to it (`look`), as the walk's own gesture.                                  | the stop's time, or any word |
| `ALLEY1-FLICKER`  | The alley is dark. One lamp far in stutters on and off; the light never reaches the mouth.                                                                                                          | 6 s or any word              |
| `ALLEY1-EYES`     | In the dark, in the flicker, a figure is barely there: a shape the lamp shows for a frame and loses, with bright yellow eyes, the same eyes as the later ones. It does not move. It is never named. | the lamp going out           |
| `ALLEY1-RELEASE`  | The eyes shut, the lamp settles low, the walk resumes.                                                                                                                                              | the walk                     |
| `ALLEY2-STOP`     | The second new alley, a little further on, is similar: the walk halts again, the head to it. This one has a light on.                                                                               | the stop's time, or any word |
| `ALLEY2-FLASH`    | The light flashes once, and the figure is in it at the back, eyes lit.                                                                                                                              | the flash                    |
| `ALLEY2-JUMP`     | On the next flash it is closer, a few steps, in glitching cubes (the `town` shader's tear), as if skipped, not walked.                                                                              | the flash                    |
| `ALLEY2-DECOY`    | WINSLOW announces the arcade (a line in the walk, `announces`-style, in his voice), and the head turns to the arcade's front to look. It plays only while no line is being typed.                   | the line ends                |
| `ALLEY2-LOOKBACK` | The head comes back to the alley on its own, now the line is over.                                                                                                                                  | the head returns             |
| `ALLEY2-GONE`     | Nobody there. The light is on, steady, the alley empty and ordinary. The stall's and bar's talk and `ls` go on as before.                                                                           | the walk                     |
| `WALK-ON`         | The walk continues to the arcade's door; it never repeats on a later pass (once per visit).                                                                                                         | arriving                     |

### The turn

| ID       | What happens                                                                                                                             | Words    | Leaves by |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------- | -------- | --------- |
| `ARCADE` | Lessons end; `use slot` turns tickets into the sudo grant in the glove.                                                                  | arcade's | `exit`    |
| `EXIT`   | Back in the rain, doors shut behind you, the dome camera now looks at you.                                                               | `skip`   | 5 s       |
| `STARE`  | Everyone stops and faces you.                                                                                                            | none     | 5 s       |
| `STIR`   | The beacon lights; VESPER interrupts.                                                                                                    | none     | 4 s       |
| `NOTICE` | WINSLOW comes apart.                                                                                                                     | none     | 3.5 s     |
| `SEEN`   | 見 speaks; FOUR NINES' front splits and **the mouth opens and starts to gnash** (`MOUTH-opening`). Small tentacles reach from the doors. | none     | 3.5 s     |
| `TURNED` | The people turn into husks (a PID each). The mouth is already behind you, closing.                                                       | none     | 4.5 s     |

### The run

| ID          | What happens                                                                                                                                                                             | Words                   | Clock                   |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- | ----------------------- |
| `RUN-GO`    | You run the street; parkour moves (vault, leap, drop, swing, slide) are scripted along the span. Camera steady (below). The mouth gnashes behind, with explosions and dissolving things. | none                    | the span's length       |
| `RUN-HURL`  | Something is thrown from ahead or the side: a car, a crate, a drone, a husk's arm. Seeded and placed with the span.                                                                      | none                    | lead time, then the hit |
| `RUN-TELL`  | The telegraph: its tag, a sound, and the word shown at the prompt (`offersOf`).                                                                                                          | none                    | about 1.5 s             |
| `RUN-DODGE` | The visitor types the dodge word, one word for one kind of thing. Right word in the window clears it as a parkour move.                                                                  | `jump`, `duck`, `slide` | 1.5 to 2.5 s            |
| `RUN-CLEAN` | The move plays (`PARKOUR`), the mouth falls back a little.                                                                                                                               | none                    | the move's seconds      |
| `RUN-HIT`   | Wrong word or none: signal drops, the camera jolts once, the mouth gains. Never below the floor, never ends the visit.                                                                   | none                    | instant                 |
| `RUN-FOE`   | A husk comes at you. The word is shown; killing it is `SHOT-*`.                                                                                                                          | `kill`                  | window as today         |
| `RUN-NEAR`  | The intersection is in sight: the world slows, crosshairs mark each way (today's `LEG-OFFER`).                                                                                           | `cd <way>`              | none yet                |
| `X1`..`X7`  | **The intersection**: the only place a way is chosen, with `cd <way>`. The crew's way, the Watcher's lure, a prize way, as today. No choice anywhere else.                               | `cd <way>`              | 16 s, then thrown on    |

### The alley and the climb (legs 3 and 4, and the first roof)

Owner, 2026-12-21: this scene needs work. More detail, darker, a little wider so it is not so tight,
and **no moving voxels and no mouth** while you go up. The way up is changed to a **fire-escape
ladder to stairs, then stairs to the roof**. The voxels start to move, because of the mouth, on the
**second roof**.

```mermaid
flowchart TD
  IN["ALLEY-IN<br/>RUN-3 comes into the alley, the mouth lost behind"] --> DARK["ALLEY-DARK<br/>darker, one failing lamp, doorway eyes"]
  DARK --> FOOT["ALLEY-FOOT<br/>the canyon at the climb's foot"]
  FOOT --> X3{"X3-SPLIT"} --> X4{"X4-CLIMB<br/>cd escape"}
  X4 --> LADDER["CLIMB-LADDER<br/>up the fire escape's ladder to the first landing"]
  LADDER --> STAIRS["CLIMB-STAIRS<br/>up the stair flights, landing by landing"]
  STAIRS --> TOP["CLIMB-ROOF<br/>over the edge onto the first roof"]
  TOP --> R1["ROOF1-QUIET<br/>still, nothing moves"]
  R1 --> GAP["ROOF-GAP<br/>cd gap: the unit, the leap"]
  GAP --> R2["ROOF2-WAKE<br/>second roof: the mouth is back, voxels begin to move"]
```

| ID             | What happens                                                                                                                                                                                                                                                                                                                                                                                              |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ALLEY-IN`     | The run turns into the alley. The mouth is behind the buildings: `MOUTH-hidden`. No heave, no bursting mouth, no tendrils at the walls here.                                                                                                                                                                                                                                                              |
| `ALLEY-DARK`   | Darker than today (`ALLEY_SHADE.dark` lowered, the shader's mirror too), richer: more bins, bags, pipes, wires, signs, steam, wet paving, posters, a shuttered door, graffiti, stacked crates, a puddle with light in it. Lit by the one failing lamp and the eyes in the doorway. Wider: today it is about 3.5 cubes between its walls (`ROOFS.edge.s1` 42.5 to `climbed.s0` 46); it becomes at least 8. |
| `ALLEY-FOOT`   | The canyon at the foot of the climb. Still, no moving voxels.                                                                                                                                                                                                                                                                                                                                             |
| `CLIMB-LADDER` | `cd escape` (the way chosen at `X4`): the fire escape's **ladder** from the ground to its first landing (a `climb` move, rungs bob the eyes by `TREAD`).                                                                                                                                                                                                                                                  |
| `CLIMB-STAIRS` | The **stairs**: flights from landing to landing up the face (`ESCAPE`, `LANES`), a storey a flight. Not a ladder from the top landing as today.                                                                                                                                                                                                                                                           |
| `CLIMB-ROOF`   | The top stair's last flight goes **to the roof**: stepping onto the first roof, the quarter opening out ahead.                                                                                                                                                                                                                                                                                            |
| `ROOF1-QUIET`  | The first roof is still: the quarter's floor is not sucked, no mouth, nothing wound in (`PIT` does not begin). The run goes on to the gap.                                                                                                                                                                                                                                                                |
| `ROOF-GAP`     | `cd gap`: onto the unit, the leap over the gap.                                                                                                                                                                                                                                                                                                                                                           |
| `ROOF2-WAKE`   | Landing on the second roof (`ROOFS.next`): the mouth is back and the voxels start to move because of it: the `PIT` begins, `sucked` begins, the mouth bursts and shoves the city out.                                                                                                                                                                                                                     |

### The attack

| ID                | What happens                                                                                                                                                              |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SHOT-charging`   | `kill` typed: the arm raises and a **charge gathers at the centre of the screen** (a ring and core that grow, in the beam colour), about 0.5 s. The world slows a little. |
| `SHOT-firing`     | The beam leaves the emitter on the wrist and crosses to the target; a flare at the muzzle.                                                                                |
| `SHOT-dissolving` | The target **dissolves into the beam's colour**: the new `dissolve` shader eats its cubes away along a noise front, shedding sparks of the same colour.                   |
| `SHOT-recoiling`  | The arm kicks back and the lens dips; the camera does not shake past its limit.                                                                                           |
| `SHOT-recharging` | The charge refills in the centre, and the arm comes back to ready. A new `kill` waits until `idle`, so it cannot be spammed.                                              |

### The pursuit

| ID                | What happens                                                                                                                                                                                                          |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `MOUTH-opening`   | At `SEEN` the mouth over the arcade (`mouth.ts`, its throat disc) opens to full.                                                                                                                                      |
| `MOUTH-gnashing`  | It keeps gnashing after you (`GNASH.chomp`), not once. It moves down the street with you, always behind, closing the distance as you slow.                                                                            |
| `MOUTH-gaining`   | As it closes it **blows things up and eats them**: small explosions (bursts of cubes with a flash), buildings and cars dissolving at its edge. A hit or late word makes it gain; a kill or clean dodge lets you gain. |
| `MOUTH-lookback`  | Once a leg the head turns to look back, as a **cinematic only** (you never look back in play): tentacles from the arcade doors reach over the street, the mouth in frame, then the head returns.                      |
| `MOUTH-hidden`    | From `RUN-3` to the second roof: out of sight (behind the alley, the climb and the first roof). No heaving, no mouth in the sky, no tendrils; the `gap` still counts but is not drawn.                                |
| `MOUTH-returning` | On the second roof: it comes back over the edge, the first bite, then `gnashing`.                                                                                                                                     |
| `MOUTH-gone`      | At `GROUND-FALL` the street falls away and the fall's own maw takes over.                                                                                                                                             |

### The train (leg 6 and 7, `WRECK-*`)

Owner, 2026-12-21. The train **stays flat** when you jump on, and you start to run.

```mermaid
flowchart TD
  X6{"X6-TRAIN<br/>cd train"} --> ONTO["WRECK-ONTO<br/>you jump onto the flat roof and run"]
  ONTO --> GLASS["WRECK-GLASS<br/>run to the glass roof"]
  GLASS --> POUNCE["WRECK-POUNCE<br/>a monster lands on the car, it dips and shakes"]
  POUNCE --> THROUGH["WRECK-THROUGH<br/>the glass gives, you fall into the car"]
  THROUGH --> GETUP["WRECK-GETUP<br/>you get up in the aisle"]
  GETUP --> SLIDE["WRECK-SLIDE<br/>the car starts to slide back"]
  SLIDE --> TURN["WRECK-TURN<br/>you turn: the car is going into the maw"]
  TURN --> TENT["WRECK-TENTACLES<br/>tentacle guys come up after you; kill a close one"]
  TENT --> TREAD["WRECK-TREADMILL<br/>you run up the car as it falls back"]
  TREAD --> FOES["WRECK-FOES<br/>kill the monsters in front of you"]
  FOES --> LEAP["WRECK-LEAP<br/>you jump off, epically"]
  LEAP --> FLYBY["WRECK-FLYBY<br/>you look back: the car zooms past with monsters on it, until gone"]
  FLYBY --> GETUP2["WRECK-LAND<br/>you get up on the platform"]
  GETUP2 --> X7{"X7-STAIRS"}
```

| ID                | What happens                                                                                                                                                                                        | Words       |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| `WRECK-ONTO`      | The car lies **flat** (no tip as you land: `WRECK.angle` is 0 until the slide). You leap onto it from the roof and your run begins at once.                                                         | `cd train`  |
| `WRECK-GLASS`     | Run along the roof to the glass roof panel (the `panes` are no longer hidden here). Hurled things (`RUN-HURL`) on the way.                                                                          | dodge words |
| `WRECK-POUNCE`    | A monster jumps onto the car behind you. The car **dips and shakes** (a capped rock, `SHAKE`), the camera follows it steadily.                                                                      | none        |
| `WRECK-THROUGH`   | The glass gives under you: shards, a short drop into the car.                                                                                                                                       | none        |
| `WRECK-GETUP`     | You get up in the aisle: the head rises, the arms catch you.                                                                                                                                        | none        |
| `WRECK-SLIDE`     | The car starts to slide back along the rail, the rail's lamps going the other way.                                                                                                                  | none        |
| `WRECK-TURN`      | A cinematic turn of the head: the car's end is going over, into the maw below. Head returns on its own.                                                                                             | none        |
| `WRECK-TENTACLES` | Tentacle guys come up the car after you. One is close: the word is shown.                                                                                                                           | `kill`      |
| `WRECK-TREADMILL` | You run toward the front while the car slides back: it feels like a **treadmill**. The aisle's floor, seats and lamps move rearward under you (`TREADMILL`), your net progress is small and steady. | dodge words |
| `WRECK-FOES`      | Monsters in front of you in the aisle, each cleared by one `kill`.                                                                                                                                  | `kill`      |
| `WRECK-LEAP`      | At the car's end you jump off, a long cinematic leap (the lens kick, slow for a moment).                                                                                                            | none        |
| `WRECK-FLYBY`     | You look back (the cinematic): the car zooms past, below and behind, with monsters on it, into the maw until it is gone.                                                                            | none        |
| `WRECK-LAND`      | You land on the platform and get up.                                                                                                                                                                | none        |

### The shutter and the ground (`SHUTTER-*`, `GROUND-*`)

```mermaid
flowchart TD
  X7{"X7-STAIRS"} --> DOWN["SHUTTER-DOWN<br/>down the stairs to the shutters"]
  DOWN --> LOOK["SHUTTER-LOOK<br/>you look back: a thing is thrown"]
  LOOK --> DODGE{"SHUTTER-DODGE<br/>the dodge word"}
  DODGE -->|"in time"| PASS["it flies past you"]
  DODGE -->|"late"| HIT["it hits you, signal lost"]
  PASS --> BREAK["SHUTTER-BREAK<br/>it breaks the shutters, a way forward"]
  HIT --> BREAK
  BREAK --> GS["GROUND-SHAKE<br/>as you go, the ground shakes"]
  GS --> GF["GROUND-FALL<br/>it gives and you fall through"]
```

| ID              | What happens                                                                   | Words                   |
| --------------- | ------------------------------------------------------------------------------ | ----------------------- |
| `SHUTTER-DOWN`  | Down to the shutters at the end of the street.                                 | none                    |
| `SHUTTER-LOOK`  | The head turns back (cinematic): an object is hurled at you from the dark.     | none                    |
| `SHUTTER-DODGE` | The dodge word, in a window.                                                   | `jump`, `duck`, `slide` |
| `SHUTTER-BREAK` | The object breaks the shutters whether you dodged or not: a way forward opens. | none                    |
| `GROUND-SHAKE`  | You go on; the ground shakes (a capped camera shake, cracks run).              | none                    |
| `GROUND-FALL`   | The floor gives and you fall through. `MOUTH-gone`.                            | none                    |

### The fall (`FALL-*`, all cinematic)

```mermaid
flowchart TD
  DOWN["FALL-DOWN<br/>you look down: your legs and arms"] --> AROUND["FALL-AROUND<br/>things fall around you"]
  AROUND --> HOP{"FALL-HOP<br/>cd an object near you"}
  HOP --> RUN["FALL-RUN<br/>you run along it, monsters on some"]
  RUN --> PORTAL{"FALL-PORTAL<br/>a portal appears at its end"}
  PORTAL -->|"misses, N times"| MISS["FALL-MISS<br/>you do not reach it, it closes or the object goes"]
  MISS --> COORDS["FALL-COORDS<br/>the crew guess your coordinates, wrong"]
  COORDS --> HOP
  PORTAL -->|"the last"| UNDER["FALL-UNDER<br/>a portal opens under you"]
  UNDER --> MAW["FALL-MAW<br/>the vortex, no sky"]
  MAW --> THROUGH["PORTAL"]
```

| ID            | What happens                                                                                                                    | Words               |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| `FALL-DOWN`   | Falling, the head looks down at your legs and arms (the arms' fall pose, the boots, the wrist glow).                            | none                |
| `FALL-AROUND` | Things fall around you: cars, signs, slabs, people (`FALL_BODIES`), turning in the air.                                         | none                |
| `FALL-HOP`    | Objects pass near. `cd <object>` (a word each: `car`, `sign`, `slab`...) takes you onto one.                                    | `cd <object>`       |
| `FALL-RUN`    | You run along it, falling with it, as a cinematic run (leaps, a vault). Some carry monsters: a `kill` (once, `SHOT-*`).         | `kill`, dodge words |
| `FALL-PORTAL` | A green portal (voxel rim, shader inside) opens at the object's far end. You run for it.                                        | none                |
| `FALL-MISS`   | You never reach it: the object tips, breaks or the portal shuts a moment before. `PORTAL_MISSES` times (3).                     | none                |
| `FALL-COORDS` | Each miss, the crew's text tries to find you and is wrong (below).                                                              | none                |
| `FALL-UNDER`  | The last time they get it: a portal opens **under you** and holds.                                                              | none                |
| `FALL-MAW`    | The maw: **no sky at all**, only the dark, a **voxel vortex** spinning violently round it, and other monsters falling past you. | none                |
| `PORTAL`      | You fall into the green ring.                                                                                                   | none                |

## Spec

Rules (owner, 2026-12-21; the words are defaults until the owner changes them):

- **One kill word: `kill`.** It aims at the nearest threat in reach (a crosshair shows which), and the
  sudo grant in the glove powers it without being typed. `sudo kill <pid>`, `strike`, `sudo pkill husk`
  and the three words the block took are removed everywhere (shell, offers, tips, tests, story lines).
  A swarm is cleared by one `kill`, which takes everything in reach. A bare `kill` never says
  "Operation not permitted" again; `kill` with no sudo in the glove is refused once, as today, until the
  grant is held.
- **Dodge words** are `jump`, `duck`, `slide`, one per kind of thrown thing. They must not collide with
  a way (`jump` is today the Watcher's lure at the last intersection: that lure is renamed) or a shell
  verb; a test fails on any collision.
- **Ways are only chosen at an intersection.** The chase's seven legs become seven runs, each ending
  at its intersection (`X1` to `X7`) with the ways, lures and prize ways it has now. Between them there
  is no `cd` choice.
- **The mouth is a pursuer** (`visit/street/fx/`, `mouth.ts`): its distance behind you is a number
  the story owns (`gap`), moved by hits, kills and clean dodges; the world draws it from that. Pure,
  seeded, tested. Its blasts and dissolves are the street's cubes taken by a seeded schedule near
  it, never more than a cap (`BITES`) and never in front of you.
- **The dissolve** is a new shader, `engine/shaders/wgsl/dissolve.*.wgsl`: a per-cube progress, a noise
  threshold, an edge band in the beam's colour (`BEAM_COLOUR`, one constant shared with the arm's shot),
  cubes shed as sparks. Targets are husks (`FOLK` cubes) and hurled things. Reduced motion: a fade in the
  same colour, no sparks.
- **The attack is a machine** (`ShotMachine`, `ShotState` classes, `docs/CODEQUALITY.md`): states
  `idle`, `charging`, `firing`, `dissolving`, `recoiling`, `recharging`; times are constants in one
  `SHOT` table, shorter by leg as `quicknessOf` does today. It is driven over the buses (`opening.acted`
  and a new `shot` event for the visor), and only the story starts it.
- **The charge is in the centre of the screen** (`Visor.svelte`): a ring and core on the crosshair, not
  on the deck. It shows `charging`, and the refill in `recharging`.
- **The camera is stable** (`player/camera`, `player/feet/rush.ts`): no head bob beyond a small
  damped vertical step, roll locked except for a capped lean into a move, the lens kick eased and capped
  (`RUSH_FOV` stays but no stacking with the shot's dip), look-backs only as the cinematic. Moves are
  hand-placed (`PARKOUR`) so the eyes' path is smooth across them (monotone, as `rideGaze`).
- **The reference run (owner, 2026-12-21):** the first alley rundown, with its head tilts, is the
  feel the rest must match; the other turns and runs do not have it yet. Its numbers are the standard:
  lean into each corner (`LEAN`, the camera roll), the eyes leading into the turn (`leadOf`, `LEAD`),
  the head's turn and settle (`RUNNING`, `settle`, `TURN_ACCEL`, `MAX_TURN`), the glance at each sight,
  the lens kick. Every other way and turn (the street, the stall, the roofs, the wreck, the station,
  and the turn of the head at each intersection) is brought to those numbers: one `RUN_FEEL` table, no
  per-way values that differ without a stated reason. Reduced motion still has none of it.
- The old fight kinds (pounce, strike, swarm, block, slide) become what comes at you in `RUN-FOE`; their
  placement tables stay (`FIGHTS`, `BLOCKING`), but each is answered by `kill` alone. The block no longer
  stops the world.
- **The alley and the climb** (owner, 2026-12-21): the numbers above, tested. The alley is made darker and
  wider (`ALLEY.wide` at least 8; the walls move, and with them `ROOFS`, `ESCAPE`, `PIPE`, the
  ways, the pit's `KEPT`, the shed, the lamp and the ledge, each of which has a test), with more
  cubes of detail kept to the walls and clear of the way (`ALLEY.clear`). The `escape` way becomes ladder, then stairs,
  then the roof (`street-chase.ts` `escape`, `moves.ts` `PARKOUR.escape`, `buildings/roofs.ts`
  `ESCAPE`, the stair built as cubes). Until the second roof nothing in the street moves because of
  the mouth: the mouths' bursts (`BURST`), the heave, the pit (`PIT`, `sucked`) and the wire/duck
  tentacles are off in `RUN-3`, `RUN-4` and `ROOF1`, and on from landing on `ROOFS.next` (a story
  fact, `roof2`, from the walker's mark). A glance down in `SIGHTS` that looks at the pit is moved
  to the second roof. The people, the husks and the lamp still move. Reduced motion is unchanged.
- **The train** (owner, 2026-12-21, one rule each, tested): flat until the slide (`WRECK.angle` 0 through `WRECK-ONTO` to `WRECK-GETUP`); the glass roof panel is a `pane` that breaks into shards (`debris`) when the car dips on the pounce and you cross it; the dip and shake are a capped rock (`SHAKE`); the car slides back at `SLIDE` and your feet run at `RUN_PACE`, the net speed is the `TREADMILL` value (small, forward) so the aisle's floor, lamps and seats visibly stream rearward under you; the tentacles are `RUN-FOE` kills of one `kill`; the leap's look back is a cinematic, the car passing under and behind with husks on it until it is gone (a seeded path ending in the maw). The old tip-on-landing (`CAR.landing`, `monster`) and `board` roof collapse become the pounce and the glass.
- **The shutter** (owner): the head turns back as a cinematic and a thrown object comes (`RUN-HURL` kind `object`, the dodge words); it breaks the shutters whichever way; the ground shakes (capped camera shake) and gives (`fall.ts`'s slab by slab, as today).
- **The fall** (owner): all cinematic, `cd` only to hop onto a nearby object (`FALL-HOP`; each object has a word and a path along it, `fallHops` in `street/fx/fall.ts`, pure and seeded), `PORTAL_MISSES` = 3 misses then the portal under you (the count and a word per object confirmed by the owner, 2026-12-21); the portal is the voxel rim with the shader inside as now. Looking down shows legs and arms (`player/body` gains a fall pose; the boots already show). `FALL_BODIES` carry monsters on some objects, and a falling monster may be killed with `kill`. **The crew's text** (`FALL_COORDS` in `script/`) tries to locate you and misses each time, closer on each miss and exact on the last; the lines are drafts and use the same speakers as now. **The maw**: the `sky` is not drawn at all (a dark void with a faint ember at the maw), a voxel vortex of cubes (`vortex`, spun hard, in the `debris` shader) rings it, and other monsters fall past, capped by `BODIES` and never nearer than `FALL_CLEAR`. Reduced motion: the vortex turns slowly, bodies still fall, hops are still typed, and no violent shake.
- Never changes: content is never locked (`skip`, `ghost`, `blackout`, `/resume`, the prompt); no
  clocks under reduced motion; a missed word never ends the visit; first person; no new résumé claims.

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

Not built: any change to `later/`; new legs; sound design for the mouth (one task flags it, below).

## Tasks

- [ ] **Two new alleys.** Add two alleys after the espresso bar to `ALLEYS` (`buildings/side-alleys.ts`), their buildings' seeds and carves; tests that the old four and the first stretch keep their cubes, that the alleys are roofed dead ends off every walked way, and that the closed-street ray cast and clearance still pass.
- [ ] **The first walk.** `visit/street/folk/walk.ts` (`WalkMachine`, `WalkState`, the marks of both stops) and a test that it plays once, never locks (any word ends a stop), and cannot run before the arcade or after `leave`.
- [ ] **The figure.** A figure and its bright yellow eyes in the two new alleys only (`WATCH_EYES`, its own material; `Watching` and `ALLEY_DOOR` stay pale); tests that no other alley uses it, that it is never red, and that the figure never moves while in view of the head (`inView`).
- [ ] **The flicker and the flash.** A seeded light schedule for each alley in `lights.ts`/`street-lamps.ts`; tests of its timing and that the second alley ends lit and steady.
- [ ] **The jump.** A glitch of the figure's cubes in the `town` shader, numbers mirrored and tested; reduced motion a cut.
- [ ] **The decoy and the look back.** WINSLOW's arcade announcement as a line of the walk and its cue row in `player/head/cues.ts`; the head's return through `glance.ts`; tests that it never plays over a typed line, always returns the head, and that the figure is gone, the light steady, when the head is back.
- [ ] **Docs and captures.** `features/opening.md` (the Street's dark-alley paragraph); captures of both stops at 1600x900 and 390x780.
- [ ] **Name the nodes.** `NODES` (id, beat, kind) beside the story script; a test that every `BeatId` from `leave` to `through`, every leg, every intersection and every `FALL_LEGS` leg has exactly one ID. Files: `visit/story/script/`, test beside.
- [ ] **Draw the machines.** The graph, the run, `ShotMachine` and the mouth into `docs/machines/opening.md` and `watcher-and-fight.md`.
- [ ] **One kill word.** Remove `sudo kill <pid>`, `strike`, `sudo pkill husk` and the block's three; add `kill`, grant-powered, nearest threat, a swarm in reach. Files: `story/chase/chase-fight.ts`, `story.ts`, `kit/shell`, `story/offers.ts`, `script/tips.ts`, `chase-lines.ts`. Tests: each fight kind ends on `kill`; the old words answer "no such command" (or the shell's own); `offersOf` shows only `kill`.
- [ ] **`ShotMachine`.** `visit/story/chase/shot.ts` (machine + states), `SHOT` table, bus events; test every transition and that `kill` while not `idle` is ignored once, not queued.
- [ ] **Charge at the centre.** `Visor.svelte` ring and core from the `shot` event; story in `_stories/`; capture at 1600x900 and 390x780.
- [ ] **Dissolve shader.** `dissolve.vertex/fragment.wgsl`, a `Dissolve` class in `engine/effects/`, `BEAM_COLOUR` shared with `arms.fragment.wgsl`; unit test for the progress curve and colour, a story.
- [ ] **Targets dissolve.** `StreetSet` husks and hurled things use it on `SHOT-dissolving`; respawn rules unchanged.
- [ ] **Recoil and recharge.** `player/body/acts.ts` gains `recoil`, `recharge` (arm); the lens dip in `rush.ts` capped; tests of the poses and the cap.
- [ ] **Hurled things.** `visit/street/ways/hurl.ts` (pure, seeded: kind, lead, tell, word, window) and `RUN-HURL`/`RUN-TELL`/`RUN-DODGE` in `story.ts`; the dodge as a `PARKOUR` move; collision test of the words; test that every run has at least one.
- [ ] **Runs and intersections.** Split each leg into a run (hurls, foes) and its intersection (today's offer); the chase beats keep their ids.
- [ ] **The train, flat.** `WRECK.angle` 0 through the pounce; the run from the leap on (`ways/train.ts`, `moves.ts`); test that the car does not tip on landing and the eyes' path across the roof has no snap.
- [ ] **Glass and pounce.** The glass roof pane, the pounce's dip and shake (`SHAKE`), the glass breaking into shards, the drop and the get-up; tests of the dip's cap and that the fall through lands in the aisle.
- [ ] **Slide, turn, tentacles.** `WRECK-SLIDE`, the cinematic turn to the maw, tentacle guys climbing the car, one close one killed by `kill`; tests of the sequence order and the head's return.
- [ ] **Treadmill.** `TREADMILL`: the aisle's floor, lamps and seats stream rearward at the car's slide speed; test that your net speed along the car is small and forward at every point, never zero for more than a beat.
- [ ] **Foes, leap, flyby.** `kill` the monsters in front; the leap; the car's flyby with husks on it until it is gone; tests that it ends gone, in the maw.
- [ ] **The shutter and the ground.** `SHUTTER-*` (look back, hurl, dodge, break) and `GROUND-SHAKE`/`GROUND-FALL`; tests of the shutter breaking either way and of the shake cap.
- [ ] **The fall.** `FALL-DOWN` to `FALL-UNDER`: the arms' and legs' fall pose, `fallHops`, the portal misses and `FALL_COORDS`, the maw's vortex with no sky and falling monsters; tests: exactly `PORTAL_MISSES` misses then success, every hop word answers, no sky drawn in the maw, bodies capped and clear of the eyes, the coordinates lines end exact.
- [ ] **The alley.** Widen and darken it, with more detail (`buildings/chase-alley.ts`, `ALLEY_SHADE` and its mirror in `town.vertex/fragment.wgsl`); tests: width at least 8, the lamp and the eyes still on, every way's clearance, nothing low within `ALLEY.clear` of the way, cube count of each piece.
- [ ] **Ladder, stairs, roof.** Rebuild `escape` as a ladder then stairs to the roof (`roofs.ts`, `street-chase.ts`, `moves.ts`); tests: `walker.test.ts` snap sweep, clearance, the moves' time, the stair rises a storey a flight.
- [ ] **Quiet until the second roof.** `roof2` fact and gates for the mouth bursts, heave, the pit and tentacles (`street-set.ts`, `alive.ts`, `spectacle.ts`, `mouth.ts`); tests: nothing moves in the alley, the climb and the first roof; it all begins on the second roof; the pit's glances (`SIGHTS`) move there.
- [ ] **The mouth pursues.** `gap` in the story, `MOUTH-*` machine, the gnash after you, the explosions and dissolving things (`fx/`), the tentacles from the arcade; tests: the mouth is never ahead of you, never inside a walked way, capped bites.
- [ ] **The look-back cinematic.** `player/head/glance.ts` once a leg at `MOUTH-lookback`, then returns; never during a dodge or a shot (held); test.
- [ ] **Pin the reference run.** Identify the first alley rundown (the way the owner means; Claude's guess is leg 3's `shotengai`/`arches` alley, `chase-alley.ts`; correct it if wrong) and record its head, lean, lead, settle and lens numbers per stretch with a sampling test beside `walker.test.ts`: the roll and turn rate each corner reaches, and the time the head takes to settle. Output: `RUN_FEEL`.
- [ ] **Bring every other run to it.** For each way and each turn of the chase (legs 1, 2, 4, 5, 6, 7, the head's turn into each intersection, and the fall's start), apply `RUN_FEEL` (lean on every corner, lead into it, the same settle); a test sweeps every way and fails where a corner's lean, lead or settle is under the reference's by more than a tolerance, so a new way cannot ship flat. Keep the snap sweep green.
- [ ] **A steadier camera.** The camera rules above in `player/camera` and `player/feet`; tests of bob, roll and cap.
- [ ] **Reduced motion.** No hurls, no gnash motion, dissolve as fade; the kill still works as one word.
- [ ] **Docs.** `features/opening.md`, `features/wrist.md`, `features/player.md` updated; `AGENTS.md` under 150 lines.

## Verify

- `pnpm vitest --run src/lib/visit src/lib/player src/lib/engine`, `pnpm check`, `pnpm lint`, `pnpm depcruise`, then `pnpm verify`.
- Captures at 1600x900 and 390x780 (`chrome-headless-shell --mute-audio`, from `pnpm build` + `pnpm preview`): the charge on the crosshair, a husk mid-dissolve, the mouth with an explosion, a look-back.
- By eye (owner): play `EXIT` to `PORTAL` once (the train, the shutter and the fall as the owner reads them) on the keyboard words; once under reduced motion.

## Review

Empty until the plan is `reviewing`.
