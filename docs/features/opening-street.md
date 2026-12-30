# The opening: the street

[Documents](../README.md) · [The opening](opening.md) · Beats: [machines/opening.md](../machines/opening.md)

```mermaid
flowchart LR
  train["train in"] --> walk["first walk"] --> turn["the people turn"] --> kill["kill words"] --> chase["chase"]
```

## Street (`visit/street/`)

| File                                                                 | Holds                                                                                                                                                                              |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `train.ts`, `station.ts`                                             | The train and the station ON-CALL                                                                                                                                                  |
| `line.ts` + `rail` chunk, `approach.ts`, `traffic.ts`                | The bend, the town on the way in, its cars                                                                                                                                         |
| `entrance.ts`                                                        | The building the line runs into, its towers                                                                                                                                        |
| `glass.ts`, `passengers.ts`                                          | The train's window panes and its people                                                                                                                                            |
| `neon.ts` + `engine/effects/light/neon.ts`                           | The signs as neon panels                                                                                                                                                           |
| `layout`, `buildings`, `furniture`, `signs`, `street.ts`, `cubes.ts` | The cubes                                                                                                                                                                          |
| `cafe.ts`                                                            | The espresso bar                                                                                                                                                                   |
| `side-alleys.ts`                                                     | The side alleys, one of them with no light, two long ones, `lanes.ts`, for the first walk                                                                                          |
| `folk/walk.ts`, `folk/looks.ts`                                      | The first walk's two stops and the looks of the arcade people (below)                                                                                                              |
| `crowd.ts`, `folk.ts`, `people.ts`                                   | Those on foot, and those who stay put                                                                                                                                              |
| `critters.ts`, `sky.ts`                                              | What else moves in it, as movers                                                                                                                                                   |
| `lights.ts`                                                          | Which lamps light it this frame                                                                                                                                                    |
| `ads.ts`                                                             | Billboards, their screens, holograms                                                                                                                                               |
| `stands.ts`                                                          | Where you stand, the ways, what you look at                                                                                                                                        |
| `roam.ts`                                                            | The place to explore                                                                                                                                                               |
| `marks.ts`                                                           | What the story has done to it, pure per beat                                                                                                                                       |
| `alive.ts` + `alive` chunk                                           | The city waking (numbers tested equal)                                                                                                                                             |
| `clearance.ts`                                                       | The room round every way walked                                                                                                                                                    |
| `quarter.ts`, `chase.ts`, `lash.ts`                                  | The five chase legs                                                                                                                                                                |
| `mouth.ts`, `throat.ts`                                              | The Watcher's mouth under the street                                                                                                                                               |
| `fall.ts`, `rift.ts`                                                 | The fall's legs, events, debris, bodies, portal                                                                                                                                    |
| `street-set.ts` (`StreetSet`)                                        | Draws it, holds the clocks; a city `District`; kills and shots are `fx/fight-fx.ts`, its lamps `signage/street-lamps.ts`, the ride in (`RIDE_STAGE`, `sinceBridge`) `ways/ride.ts` |

- The street is closed: no sight line out (tested by ray casts).
- The espresso bar (owner, 2026-12-08: old Italian, belonging to the city; walked to and read,
  not entered) replaces one building's shopfront (`inCafe`) and takes that building's seed, so it
  meets the same end. Its stand is off the middle of the road (`STAND_ASIDE`) and its name is the
  one sign facing across the street (`faces`). On a phone its stand looks high enough (`FACES.cafe`)
  that the name sits under the crew channel (`stands.test.ts`).
- **The stall and the bar speak the résumé (owner, 2026-12-09)** (`menu.ts`): menus built from
  `content/` (tested), still noodles and coffee. `eat` at the stall (or `use cook`) and `drink`
  at the bar (or `use machine`) print two résumé facts each and teach a command for the visit:
  `pstree` and `top` (`Story.knows`). Once each; a skip hands both over. Each deed (`eat`, `drink`)
  also lifts a 1.5 s puff of steam past your eyes (`whiff.ts`, fired by `StreetSet.acted`; a still
  wisp under reduced motion); a refused or repeated line has no deed, so no puff.
- **A living street (owner, 2026-12-08):** 31.5 wide, 300 long (the last 90 added 2026-12-11: the first chase run is that much longer; more people and ads fill it), moody, and always moving.
    - What the street grew by is added past the old end; the first stretch's buildings keep their
      seed, so the ways laid among them stay true. What is behind the left row stands `WIDER` out: a
      whole number of coarse cubes, or the quarter's blocks snap elsewhere.
    - **People must move like people (owner, 2026-12-08):** simulated, not looped: they turn no
      faster than `TURN`, ease round each other, never overlap, pause and look about. Limbs turn
      whole on joints; the legs are timed to the ground covered (`STRIDE`). All tested over five
      minutes of the street, with: nothing built walked through, nobody within 4.6 of where you walk.
    - A lane narrower than two bodies jams: no umbrellas or pauses outside the wide left strip.
    - **Screens (owner, 2026-12-11)** (`streetScreens`, `engine/effects/surface/screens.ts`, the `screen`
      shader): a presenter talks on the billboards marked `talking`, angled off the wall (`ANGLED`)
      or it is hardly seen. From the beat the street stares (`WATCHING`) they stay on their walls and
      all go wrong in the same instant: one grinning picture on every screen, flickering and
      jumping sideways in unison, colours rolled off so none clip; red as the waking reaches it
      (`screenState`). Under reduced motion, no stagger either.
    - **Better people (owner, 2026-12-10):** faces, an open coat, and by seed one thing to wear
      (`WEARS`); standing about they find things to do with a hand (`gestureAt`), and some walk
      reading from their wrist (`READING`).
    - Once the city wakes the animals and machines are gone within 2 s; **the people stay and turn on
      you** (below). Flyers stay.
    - **Darker (owner, 2026-12-10):** the street gives up most of the sky's light (`STREET_DIM`)
      and its lamps burn brighter (`LAMP_GAIN`). Seen from the train it keeps `RIDE_DIM`.
    - **The dark alley (`DARK`) foreshadows the chase:** no light reaches it (`Void`), pairs of eyes
      of two sizes open in it (`Watching`: pale, never red while calm), some pair nearly always;
      coming by its mouth you hear it breathe and click (`lurks` → `city.lurked`, the `lurk`
      effect). Passers-by hurry past, robot dogs stare in, nobody enters. Once the world turns, black arms (`Gloom`) grow out of it right
      across the road, over your head as you run.
    - The other alleys are roofed dead ends; you are never prompted into any of them.
    - **The first stretch has life (owner, 2026-12-22):** the stall is pinned at 61–70 by the chase (leg 2's `stall` way and swing, leg 3's
      passages at 47–67, the collapse stretch at 70), so the road before it is filled instead of the stall moved: the crowd walks from 22/24
      (`ZONES`), six more people stand about 20–55 (`PEOPLE`), two more vending machines (`VENDING`, 20 right, 33 left), three small shop signs
      (`kissa`, `ramune-early`, `chemist`) and a warm spill light at 25. Tests keep them spread (no gap over ~20 units).
    - **The first walk (owner, 2026-12-21, reworked 2026-12-22)** ([machine](../machines/opening.md#the-first-walk-and-the-looks-visitstreetfolkwalkts-looksts)):
      once, on the way to the arcade in `roam`, the walker halts abreast two long alleys, each 48 deep, 9 wide and 18 high:
      `FIRST_LANE` on the **right** at 118.5, a long walk past the espresso bar, and `SECOND_LANE` on the **left** at 216, out in the empty
      stretch (`LANE_DEEP`). Stands `lane1` (after `alley`) and `lane2` (after `backalley`); both are street spots too, so `cd lane1` and
      the State map have them (the map also draws the `walk` machine under `roam`). The alleys are kept clear of the quarter and the
      city behind the rows (`street.ts` `keepOut`), so you see down the whole of them. The lights by both are turned down: their lamps
      give `LANE_DIM` of the walk's light and the neon spill beside them is dim.
    - **First alley (right, 118.5; 72 deep, 20 high):** a long dark yard of bins, crates and rats (`lanes.ts` `dress`; the rats scurry to and fro as movers, `folk/rats.ts`). An ordinary
      man (a jointed person, never cubes: `MAN.leaning`, pose `smoke`, a cigarette's red end) leans on its wall under a lamp
      (`leanerLamp`), smoking. You halt, **the head not turned**: a rat runs the wall to a bin (`BIN`) and **knocks it over** (a `clatter`,
      cue `knock`, `KNOCK_AFTER` s), and the noise is what turns the head, easing onto him; the lamp flickers out; **in the dark he looks round at you sharply**,
      eyes bright yellow (`Stance.glare`); **then** the visor zooms in on his eyes; something draws you off (a clatter, the head to the
      espresso bar: `AWAY_CALL`); looking back, the lamp is on and he is smoking again; the walk goes on.
    - **Second alley (left, 216; 132 deep, 34 high, 12 wide):** a walkway, not a yard: shady doors (lit, shut, under neon:
      `BUSINESSES`), their signs hung over it (`walk-*` in `street-signs.ts`), bins, crates, rats, and six lamp posts 26 high (`POSTS`,
      `postOf`). Empty and dark. You halt and **look first at a sign over its mouth that points into it** (`lane2sign`, the first `walk-*`,
      larger and guttering), then down the alley (`secondDown`): the light by its mouth flickers off. Then far down (118 in) a post's light comes on with the same man
      under it (`MAN.posts`, eyes lit), goes off, and the next one nearer comes on with him under it, **quicker each time** (`STEPS`:
      1.9, 1.3, 0.9, 0.62, 0.42, 0.28 s), torn in glitching cubes as he gets close; then WINSLOW's line (`DECOY_LINE`) pulls the head
      to the arcade (`walk.called`), and the alley is dark and empty. A typed word ends any stop; nothing locks. Once per visit.
    - **Sound and nerves:** every cue of the walk is one `walk.felt` (`knock`, `glare`, `away`, `step n of 6`, `tear`; `walk.ts` `WalkCue`,
      `first-walk.ts` `felt`): `dread` (a horror sting) when he looks round, `clatter` when you are drawn off, a `thump` for each step
      nearer (two, then three beats close behind as he gets near, and a sting at the closest), and `glitch` whenever anyone glitches in
      sight (the walk's man or an arcade person: `StreetSet.glitching`). Each also sends `watcher.startled` (level 1 to 3): the
      identity panel at the top right flickers its warnings (IT SEES YOU, WARNING…) and its pulse races and spikes (`Hud.svelte`).
    - **The visor** zooms in on what the walk has the head on (`Player.zoom`, up to 2.6×, eased; `Visor.zoom`) and shows it: a ZOOM
      readout and bar at the foot, and an arrow riding the tick ladders at the sides for how far up or down the head is (`Visor.pitch`).
    - **The arcade people look (owner, 2026-12-21)** (`looks.ts`): now and then one of `ARCADE_FOLK` in view (`inView`) turns their head to you,
      their eyes light the figure's yellow (`Stance.glare`), they tear (`FOLK` glitch) and are as they were; the first time WINSLOW says
      "That's odd. Must be a bug." (`StreetSet.remarked`). A few a visit, one at a time, never at a stop of the walk, never in the
      street's turn (`WATCHING` beats take them over).
    - Under reduced motion: no flicker (steady dim lamps), no tear, the man cut in and out as in the lively walk, the look and the zoom
      a moment, the line said without calling the head; a look is a steady glance and a cut back.
    - Not built: a figure that follows (it never moves); the looks after the arcade.
    - Under reduced motion lamps neither stutter nor breathe (the people still walk).
- Foreshadowing stays subtle; a test forbids naming the Watcher there.
- Signs never flicker once the story has changed them.
- Behind you the street falls away a stretch at a time, never under you.
- **Holes** (`holes.ts`) open in the road as the city wakes, off every way (tested), a tentacle
  rising from each; their numbers and places are mirrored in the `alive` chunk.
- **The great mouth** (`mouth.ts`: three rings of voxel fangs in gum, their rings and teeth the
  Watcher's face from `engine/voxels/figures/maw.ts`, drawn as dark cells with a lit edge, never flesh;
  `throat.ts`: the shader disc behind them, black with thin contour rings). Teeth are pale bone stained
  dark red at the root with a blood point, clear against bruise-dark gum raw red where it holds them.
  Every few seconds a hot code scan (`codeScan` in `town.fragment.wgsl`, under 3 Hz, still when `gnash` is 0)
  runs in over gum and teeth from the lip to the throat. The teeth are `FANG` bone, lit above the gum (`TOOTH_GAIN` against `GUM_GAIN`, tested). A street mouth draws fewer teeth than the face (`TOOTH_SPACE`) so each stands apart, and has nine long tentacles, each with eyes down its length and one at its tip (`FEELER_EYES`), whose slits turn to you. Each mouth has `EYES_OF.lip` eyes round its lip and one on each
  tentacle tip (`Material.Eye`: slit turns to you, blinks), never in a way opens under the end of the street as the shutter goes, and bites down on it
  (`GNASH.chomp`). The barrier goes too, leaving you on the lip to see down. A mouth is a place,
  a facing and a radius in `MOUTHS`; its numbers are mirrored in `town.vertex.wgsl` and tested.
  Still when less motion is asked for.
- **Mouths out of the city** (the rest of `MOUTHS`): one over the arcade's doors at `seen`, then
  one as each leg of the chase after the first begins (the first has none: the arcade's is the
  last you saw), with tentacles, the head turned to it (`mouthSeen`, before
  any other moment). A mouth's tentacles never droop below `FEELER_FLOOR` over the pavement (tested with the crowd). A bursting one shoves the city out from in front of itself (`BURST.wide`,
  `reach`; the ground stays): heaving buildings hid every spot otherwise.
    - Place one in open sight of where its leg begins and out of every way (both tested), then look
      at it in real play: admin-map jumps stand you facing elsewhere.
- **The mouth that pursues (owner 2026-12-21)** (`story/chase/chase-mouth.ts` machine, `docs/machines/opening.md#the-mouth-that-pursues`;
  `street/fx/pursuit.ts` numbers, `fx/pursuer.ts` drawn): the mouth over the arcade's doors follows you down the street, always behind you by the
  story's `gap` (`mouthShift`: moved along `s`, never ahead of you, never past `PURSUIT_END` 92 where the third leg's ways rise; tested never inside a walked
  way). The shader moves only mouth 1 (`burst.z`, hides it with `burst.w`, `LatticeSkin.setPursuit`); `shoved` follows it so the city leaves its way.
    - **Bites** (`bitesAt`, seeded, at most `BITE.most`, never within `BITE.clear` of you): blasts (a flash and nine cubes thrown out, `blasts` debris) and pieces
      of the city dissolving in the mouth's ember (`eaten`, a second `Dissolve` with its own `colour`, not the beam's green).
    - **Vortex (owner, 2026-12-27):** every `VORTEX.every` 6 s `count` 2 pieces of the city by the road between it and you are torn up (a dissolve where they stood) and their cubes
      spiral in round the line to its mouth over `life` 3.4 s, shrinking as they go in (`pullsAt`, `pullChunks`; the blasts' debris emitter draws them, 96 at most, tested).
    - **Look back as you run (owner, 2026-12-27):** once, `GLANCE.after` 4 s into the chase's run (`Pursued.running`) with it gnashing behind you, the head turns to it for `GLANCE.seconds` 2.8
      (`Pursuer.glance` → `Player.lookBack`, a cinematic; `lookedAt` holds the head). None under reduced motion.
    - **Fritz (owner, 2026-12-27):** whenever it is behind you (`gnashing`, `gaining`, `lookback`) the visor tries to lock on it and cannot, and is on the fritz (`FRITZ` 0.95 in `visor-alerts.ts`).
    - **Eyes (owner, 2026-12-27; the first try was too messy and the colours wrong):** `EYES_OF.lip` 4 (three times as many on the great one), seven cubes across, set out on the lip (`out` 1.3): a pale
      bone-white ball, a filled blood-red iris, a black upright slit (`ring` 2, 0, 1 of the seed; `town.fragment.wgsl`). A tentacle has two down it and one at its tip. The vortex's cubes are few and small (`VORTEX`).
    - **Visor:** while gaining, `StreetSet.sight` gives it as a `maw` (scanned, glitching, never locked) with `pursuer: true`, so the head is not turned to it as
      a moment; `glitch` alerts come faster the nearer (`MAW_GLITCH`); the radar shows a red ring (`BlipKind` `maw`).
    - **Look back** (a cinematic, once, at the turn into the alley, owner 2026-12-26): in `lookback` the head turns to it as it eats past you along the
      street (`LOOKBACK_HELD`, through `Follow`, never a snap); held during a dodge, never against a shot or a pounce. Until then it chases the whole main street.
    - Not built: sound for the mouth.
- **A slide under a tentacle** (`duck.ts`, `PARKOUR.wires`): on the first leg's `wires` way a tentacle hangs low over
  the right-hand pavement, no further in than the way; the clearance test lets a slide pass under it.
- By the narrow ways behind the row buildings barely sway (`WAYS`, mirrored in the shader), and
  no rain falls under the shotengai's roof.
- The chase: each leg offers ways, arcade prizes open more; dawdling gets you struck (signal
  only, never below the floor).
- **The people turn on you (owner, 2026-12-08):** from `leave` everyone stops and stares
  (`staring` in the crowd's machine; regulars turn head, then body), twitches from `stir`, and
  glitches into tentacle people at `turned` (`turned.ts`; a tentacle's cubes lie end to end, never sunk into one another: tested). In the chase those beside you lunge
  (never nearer than `LUNGE.clear`) and a pack follows your own trail (`pack.ts`), so it needs no
  paths of its own. The second leg opens with a look back (the first keeps the eyes ahead, as does the second for its moments) (`player/head/glance.ts`). The pack are four forms (`FORMS` in `folk/turned.ts`: halo, maw, arms, hump).
    - Their figures carry both forms; `Stance.turn` swaps cubes and marks them `FOLK` for the `town`
      shader, which then leaves them out of the street's heaving and falling.
    - Dawdling is them grabbing you (`thing: 'grab'`; `'globe'` holds them off). The wall's lash is
      now only the fall's.
    - Reduced motion: they stare; the change is a clean swap; no look back.
- **They are processes (owner, 2026-12-08)**, `turned` to `cliff` (`processes.ts`, owned by the
  story): every turned figure is a `husk` with a PID; killed ones respawn under a new one.
