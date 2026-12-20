# The arcade (FOUR NINES)

**FOUR NINES is the résumé of a distributed-systems expert, as a small cluster you hack (owner,
2026-12-09).** Each lesson leaks one fact of the owner's onto its ticket; the tickets buy a
just-in-time grant of root (`sudo`), carried in the power glove into the chase and beyond.

[Documents](../README.md) · Spec: [TUTORIAL.md](../TUTORIAL.md) · States:
[machines/opening.md](../machines/opening.md#lessons-the-arcade)

## In the street's building

```mermaid
flowchart LR
  street["street ground, stand door"] <-->|"OUTSIDE, through the doorway"| spots["arcade spots<br/>player/feet/arcade-ground.ts"]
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

## The back hall: the kart loop

```mermaid
flowchart LR
  gallery["spot gokarts<br/>use track kill | partition | heal | retry"] -->|"deed use track n"| set["ArcadeSet.acted"]
  set --> track["Track (track.ts): 5 nodes, quorum 3"]
  track -->|"snapshot"| karts["Karts (karts.ts, kart shader)"]
  track -->|"headlamps"| lamps["lamps + glass over the window"]
```

- Behind the back wall at `HALL.z` (56) the room goes on to z 152, and is wider than the room before
  it (`HALL.half` 30; the building is carved to match). The hall is a pit `HALL.pit` (5) below the
  floor: **the sea stands at the street's own level, so a deeper pit would be under water** (owner,
  2026-12-14). `ROOM.back` and `ARCADE_ROOM.deep` are 152 together; the street's rear blocks stand
  just behind it, inside the ground the atlas keeps (`buildings.ts`, tested).
- The **course** (`course.ts`) is a **figure of eight with a bridge**: over 225 units a lap, a
  ramp up to a level deck 8.8 over the floor at the crossing and down again, the other way running
  under it; karts run at about 40 a second and tip to the slope. Five karts, seen from the
  `gokarts` spot.
- **Racing rave:** at `gokarts` the jukebox switches to its driving track (`RACING_TRACK`) with the hall's
  racing tune (`RACE_TUNE`) over it, and the hall's lamps strobe on the beat in turning colours
  (`lights.ts`). Everything of the arcade's is drawn indoors: no fog, mist or banks (`setIndoors`).
- **Road and ground:** the road is asphalt with white edge and centre lines, a chequered start and
  rumble strips; the ground round it is pale stone. The floor under the bridge is painted from the road
  on the ground only (`nearestGround`), so there it is one road; the way over is a road of its own on
  the deck. The walls carry ribs, banners, boards, a chequered far wall and a start gantry (`walls()`).
- **Scoreboard** (`scoreboard.ts`, `board` shader): hung over the crossing, each kart's laps, who
  leads or is down or cut off, what the cluster is doing, and the laps agreed.
- **Confetti** (`confetti.ts`): a kart making a lap fires a cannon each side of the line and the
  room hears it (`arcade.lapped`, effect `confetti`); a lap is the line crossed in the run of
  things, never a jump (`madeLap`: a heal puts them on, no confetti).
- **Consensus karts** (`track.ts`, drawn in `docs/machines/opening.md`): one leader; a lap commits
  only when 3 karts on the leader's side cross the line; `kill` the leader (an election runs
  `ELECTION_SECONDS`), `partition` into 3 and 2 (the two never commit), `heal`, `retry`.
- The `Track` lives in `ArcadeSet` (a world part, no bus): the gokarts spot's words are `use track <word>`
  (not `kill`, which is the shell's), told as a deed. Optional: gates no lesson, ticket or grant.
- The hall is a **pit** (`HALL.pit` below the floor): you stand on a deck over it at the opening in
  the back wall (`gokarts`, head tipped down to take the whole loop in), behind a glass rail
  (`RAIL`). A stair down the right wall is chained off. A crowd on the infield and a referee at
  the line (`PEOPLE`), and a driver sat in each kart (`karts.ts` `driversAt`).
- The STAFF ONLY door stays shut (and says so, `signs.ts`).

## Walking, signs, glass, machines

- **Walkways** (`walkways.ts`): every pair of spots has one direct way, found over the room's own
  solids (A*, pulled straight, corners rounded) and walked with the heading blended through any
  corner (`legs.ts` `BLEND`). No stops on the way, no sharp turn (tested).
- **Signs** (`signs.ts`, neon panels): HIGH SCORES, PINBALL, PRIZES, CHANGE, GRAB.EXE, PHOTO, GO KARTS
  and STAFF ONLY on the door. **Glass** (`panes.ts`): a pane over every screen, the claw's case, the
  score wall and each pinball playfield, and the deck's rail.
- **The room's cubes** are laid by `interior.ts` from `interior-structure.ts` (shell, hall, walls, lights), `interior-cabinets.ts`, `interior-props.ts` and `interior-people.ts`; `interior.test.ts` holds the cube count of each piece.
- **Machines** (`interior-cabinets.ts`): five upright styles (`STYLES`: width, art, marquee, controls, crown),
  three pinball tables on the right wall (spot `pinball`), a ranked high score wall.

## Structure, theme, motion

```mermaid
flowchart LR
  theme["theme.ts: cyan, pink, amber, violet"] --> lamps["lights.ts"] & signs["signs.ts"] & karts["karts.ts"]
  theme -. "ARC_* in palette.wgsl" .-> shader["town / glass shaders, indoors"]
  structure["structure.ts: vault, columns, bays, halo, gallery, spiral"] --> room["arcadeBlocks()"]
  motion["motion.ts: claw, balls, flippers, mirror ball"] --> moving["ArcadeSet.moving skin, every frame"]
```

- **One palette** (`theme.ts`): nothing in the room picks a colour of its own. Indoor cube neon takes the
  four by its seed (`TUBE` seeds in `structure.ts`: the shader picks by `fract(seed * 5.3)`).
- **Structure** stays inside `ROOM` (the carve and closure tests are unchanged). The gallery (`GALLERY`,
  floor at y 9) is above the route band (A* stops at 8.3): nothing walks there. The spiral stair is
  chained off at its foot (thing `upstairs`, spot `back`); two people stand up there behind a pane.
- **Machines:** `STYLES[].shape` gives each cabinet a silhouette of its own (tower, racer, stack, gunner,
  dance pad), `pinball(..., variant)` three tables. The booth (arched crest, photo strip), counter (scalloped canopy) and change machine (hopper, coin tray) each add a feature of their own.
- **Motion:** `movers(time)` returns a fixed `MOVERS` cubes the `moving` skin is told each frame (claw
  loop, balls, flippers, mirror ball). Pure and tested; reduced motion holds time at 0.

## Look, sound, secrets

- **Light:** `ArcadeSet` sets its own lamps every frame from a pool (`lights.ts`: cabinets that breathe,
  flickering pinball lamps, a sweeping searchlight, the line's flare on each committed lap, a
  headlamp per running kart), the `LAMP_COUNT` nearest the eyes, with `ROOM_DIM`; the glass is one calm `PaneGlass` (no rain).
  Metal faces looking up take a lamp's wet gleam in `town`: the hall's lane shines.

- Cabinet screens: `cabinet` shader (`screens.ts`). Room sound: `kit/audio/mixer/audio-room.ts`, mixed per
  spot by `arcadeRoom` (`sounds.ts`): the hall's bed always going, the kart engines at the karts,
  the street's traffic through the doors, and a **soft machine** by each cabinet, the changer, claw,
  booth, counter and pinball (`SOFT`: `kit/audio/beds/machines.ts`, heard only within about 3 units, never
  over `MACHINE_CEILING`; the dead DEEP STACK has a failing supply, no tune). Jukebox: 7 tracks (`kit/audio/beds/jukebox.ts`), the track held by the mood machine.
- **Tells:** seen once each, at most one while a lesson is offered, never before their lesson.
- **Hidden messages** (`hidden.ts`): each decodes from the thing itself; tests prove it does and
  that nothing says it plainly. A second look gives a `second` line.
