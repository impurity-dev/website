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
- **The mouth that pursues (plan 06, owner 2026-12-21)** (`story/chase/chase-mouth.ts` machine, `docs/machines/opening.md#the-mouth-that-pursues`;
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

```mermaid
flowchart LR
  line["kill / sudo kill pid / sudo pkill husk / strike"] --> story["Story.killing"]
  bare["kill without sudo"] -->|"Operation not permitted"| log["the log"]
  story --> shot["ShotMachine<br/>charging, holding, firing, dissolving,<br/>recoiling, recharging"]
  shot -->|"opening.shot"| visor["Visor: charge at the centre,<br/>lock-on reticle"]
  shot -->|"firing: husks + acted zap"| set["StreetSet: Dissolve (matrix code),<br/>pack knocked back, respawn"]
  story -->|"opening.incoming"| arrows["Visor: arrow at the edge,<br/>bracket closing on it"]
  set -->|targets| tags["Visor tags (tap = sudo kill)<br/>world.targets: Tab"]
```

- **The shot (plan 04, owner 2026-12-22), a kamehameha:** every kill word (`kill`, `sudo kill <pid>`,
  `sudo pkill husk`, the block's) runs the one `ShotMachine` (`story/chase/shot.ts`, times in `SHOT`,
  shorter by leg): `charging` (both arms pull back and in, trembling; a big ring, rays and a swelling
  core gather on the crosshair; world slows to `CHARGE_SLOW`, the fights' windows hold), `holding` (the
  pause: arms still at full pull, the charge humming), `firing` (the arms thrust out; the kill lands:
  husks die, `zap`, a huge beam and a screen flash), `dissolving` (`Dissolve`: the body is all matrix
  code in `BEAM_COLOUR` from the first frame and wears away where it stands, never falling (owner, 2026-12-26)), `recoiling` (arm `recoil`, lens dips `RECOIL_DIP`),
  `recharging` (arm `recharge`). A kill typed while it is busy is lost once, never queued. A bare
  `kill` takes what is coming (a swarm: all), else the first behind you; with the glove's sudo
  grant it is enough. Reduced motion: the same shot, a still ring, a fade instead of the wearing away.
- **One target, a beam; many, a pulse; always let it cook (owner, 2026-12-23):** a lone kill is a beam
  from the glove, the arm aimed at the body and the visor lock held on it (`FightFx.locked`) through
  the whole `dissolving` (`SHOT.dissolving` = `DISSOLVE.seconds`, not shortened by leg). A sweep
  (`pkill`, a swarm: the `zap` deed's `pulse`) is one blast of rings from the glove, no beam, one arm
  kick. A `cd` typed while `firing`/`dissolving` says so and goes once the body is gone (`afterward`).
- **The shot reads as one flow (owner, 2026-12-23):** `charging` 1.2 s (whine `charge` sound; the
  centre readout's bar fills; the head swings onto the target on a spring, `Pursuit.aimed`, see the head below),
  `holding` 0.5 s (`charged` chime, readout `CHARGED`, the outline and ring hum), `firing` (`FIRE`),
  `dissolving` 1.1 s (the beam stays on the body as it is carried, thinning; the outline stays). The
  target's lock is the `attack` form of the one lock-on icon (`VisorLockOn`, `docs/features/visor.md`): red, the square rounds into a circle as it locks (0.5 s), and READY flashes beside it at `holding`. It is outlined head to foot in the visor (`Lock.body`, `VisorLock`), not in 3D. The leg's clock
  holds while it charges. A sweep aims the head at none. The dissolve is drawn at the person's size (`DISSOLVE.cube` 0.72: nine cubes high is `EYES`), where the body was last drawn even if its process has left the list.
- **`strike` is a punch (owner, 2026-12-22):** the same machine with `PUNCH` times, no deck charge or
  visor ring: the right arm's `strike` act (drawn back, driven out, the left coming up to guard)
  starts at `wind`, and the hit (`punch`) lands as the fist is out.
- **Every look in the chase eases (owner, 2026-12-23):** what the head looks back at (a look back,
  a moment, one pouncing, what the deck is on) goes through one `Follow` (`player/head/easing.ts`): a
  critically damped spring on the turn (`FOLLOW_OMEGA`, about a second for a half turn), on the wall's
  clock, unwrapped so a thing crossing straight behind does not flip the head. A swing of over about
  60° slows the world to `SWING_PACE` 0.5 until the head is round (`Parallax.swinging`; never under
  reduced motion). The feet's pitch is limited as their yaw is (`limitedTurn`). A way typed while
  the deck is on a lone target does not turn the head (`Chase.onTarget`); it turns once the body is gone.
  A new look always comes the short way; a thing nearly overhead (past about 55°, a mouth over the
  street) stops turning the head round; the swing is never faster than `MAX_SWING` 4 rad/s (owner,
  2026-12-23: the second mouth spun the view). Close to what the deck is on (under `AIM_ROOM.near` 8),
  the lens widens by up to `AIM_ROOM.most` 35%, so it is not right in your face.
- **The lock matches the alleys (owner, 2026-12-23):** one coming at you alone is scanned and locked as
  the alleys' man is (`alert.tracked` with its pid, `DANGER · HOSTILE CONTACT`, the cursor to it, log
  `TRK <pid> · HOSTILE · LOCKED`), steady (no glitch); a kill at it turns that same lock into the
  attack (`docs/machines/watcher-and-fight.md`). A bare `kill` takes one of the pack already running,
  never one still spawning; a target gone while `holding` loses the shot too. Each mouth breaking out
  (`StreetSet.sight` with `maw`, while the head is brought round to it) is scanned as the alleys' man is: it tries
  to lock and glitches. Once the shot fires nothing is drawn round the body (no 3D box, no visor
  outline): the dissolve is the erasing; the lock icon stays to the end. The visor projects
  with the camera's roll and the canvas's own shape (`View.roll`, `framing.ts`).
- **The visor points at what comes (owner, 2026-12-22):** `opening.incoming` (a fight's coming
  and over) gives `Visor.threats`: an arrow at the edge to turn toward, a bracket closing in view;
  `Visor.locks` are the reticles on what the shot is aimed at. Hurled things use the same
  `ThreatKind 'hurled'`: a hurl is one (`opening.hurled`).

- **Runs and hurls (plan 05, owner 2026-12-21):** each leg is a run then an intersection (`script/nodes.ts`,
  `docs/machines/opening.md`); a way is chosen only at the intersection. On a run, things are thrown at you
  (`ways/hurl.ts`: car, crate, drone, sign, arm), told 1.5 s ahead, cleared by `jump`, `duck` or `slide` in a
  1.5 to 2.5 s window as a parkour move; a miss costs signal and jolts the visor, never ends the visit. A kill
  dissolves one. Reduced motion: none thrown. The old `jump` lure is `fence`.
- **Dodges and locks (owner, 2026-12-24):** `jump` is a real hop over the thing: it comes on to you so as to pass under the
  hop's middle (`Thrown`), the eyes rise 2.6 and look down at it (`feet/dodge-look.ts`); `duck`/`slide` drop the eyes near the ground
  with the head back and the world rolled. Things are thrown only on the road legs (`ROAD_LEGS`: `chase1`, `chase2`, `chase7`; owner 2026-12-27): never in the alley, the climb, the roofs or the train's leg, so there is nothing to jump or slide there. Whatever attacks you
  alone, is thrown at you or is shot is held by the head and the cursor through the slow part and for `LINGER` (0.9 s) after.
  A shot's bodies are scanned in green as the alleys' man is (`TargetField` shell, no box) and then dissolve as their own cubes
  (`cubesOfBody`) into matrix code. Typing more of a name once the head is round to it never moves it (`HeadLook`).
- **Alarms, stalking and gaps (owner, 2026-12-24):** a warning sounds `warn` and the danger lock sounds `alarm` (`alert.sounded`,
  the siren not repeated within 6 s); the whole visor takes amber (warning) or red (danger, a hit) (`data-alarm`), and its alert is
  drawn in vector. While the walk holds you on the man (`walk.held`, the two alleys) the song drops out to a heart and dread
  (`AudioEngine.setStalked`). The glitch outside the arcade is a re-scan of him that flickers for `RESCAN` (2.4 s) before the head is
  drawn off. Anything flickering badly (the glitching person, the man torn) is a red `glitch` blip on the radar. Between events of the
  chase (a fight, a thing thrown) at least `EVENT_GAP` (3.5 s) of quiet passes. A body the shot hits is frozen where it stood and
  dissolves in place (`FightFx` `frozen`).
- **One feel for every run (`RUN_FEEL`, `player/feet/character-controller.ts`):** the numbers of the alley run
  into leg 3's `shotengai`/`arches` (lean, lead, settle, a damped stride bob); a test sweeps every way and
  every intersection turn and fails where a corner falls under them.

- **Space (owner, 2026-12-26: every meeting was far too close):** `ENCOUNTER.clear` 7 (`plunge/pack.ts`) is the nearest any of the pack, a pounce, a rush, a climber or a blocker
  comes to your eyes (`Pack.kept`); the pack runs `near` 20 behind you, `closest` 12 at the chase's height; the mouth's gap is `GAP.near` 26 or more, so no cube of it comes
  within twice `ENCOUNTER.clear` (tested). At most `PACK.few` 2 of the pack are inside `PACK.crowd` 30; the other ten run in a mass beyond it.
- **Things thrown** fly the line the feet take (`hurlPath` `route`), never straight across the city (`fx/hurl-clip.test.ts`, `integration()`, finds any that clip). A jump
  goes straight up: no turn of the head, no drift (`Parallax` `hopping`).
- **Fliers** (the `drone` kind): in to `STANDOFF` (twice `ENCOUNTER.clear`), fire a bolt (`boltAt`, half way through the window) and break off climbing; the bolt reaches you as
  the window ends: duck it, or shoot the flier (`kill`), which cancels the bolt. A run too short for the standoff gets a sign in place of the drone.
- **The screen's eye** (`WatcherOverlay`: the eye on the static, with its spotlight) is not shown from `seen` to `cliff` (`inChase`, `content/beats.ts`). The top-right `Hud` figure stays (owner, 2026-12-26).
- **One mouth (owner, 2026-12-26):** the mouth that follows you and the maw you fall into are the same (`mouthBlocks`): rings, teeth, eyes and eyed tentacles. The maw is the bigger, finer one (`GREAT_FINER`, twice the lip eyes, more tentacles).
- **A chasm below, sky above (owner, 2026-12-26):** once any stretch has begun to fall away behind you (`StreetSet.chasm`, `behindGone`) the sky stays, but under the horizon `chasmOf` in `sky.fragment.wgsl` marches a **cyber grand canyon** (owner, 2026-12-27: its structure, not its colour): terraces of dark voxel stone (`canyonLevel`, `CANYON_STEP` 15) stepping `CANYON_DEEP` 150 down to a winding gorge, walls banded in strata with heat in the seams, lightning crawling across the ledges (`wallArc`, stepped 2 Hz) and forking up out of the depths, a snow of static (stepped under 3 Hz; still under reduced motion). It eases in (`Renderer.setCalm`'s `chasm`).
- **Glitch is a rising red wave (owner, 2026-12-26):** people, the pack, the mouths and the torn city glitch by `waveOf` (`chunks/wave.wgsl`):
  one slow pulse every 8 s climbs them from the ground (5 s, eased), whole cubes lean aside along one heading and redden as it passes
  (`vGlitch` carries the glow); people lean only 0.1, so they do not wobble. Smooth; no
  beats, no per-cube chance, no blinking, shearing or screen tear (`tornBy`, `stutterOf` and `glitchOf` are gone). `chunks/stutter.wgsl` is unused and to be deleted.
- **Thinner street (owner, 2026-12-26):** `BUDGET` (`ways/budget.ts`): the pack is `PACK.many` 7, one inside `crowd`; two hurls a run only on a long one; one flier, one mouth, one moment. VESPER and ORIN hover above and fire lasers at what is thrown; a dodge is a sequence (`docs/features/cinema.md`).
- **More room, and what the fallen street shows (owner, 2026-12-26):** `ENCOUNTER.clear` is 12 (pack `near` 28, `closest` 18, `start` 34, `crowd` 40; a mouth's gap `GAP.near` 40; a thrown husk `THROWN.far` 16). A husk over ground that has fallen drops (`DROP`) and is gone, never walking on nothing
  (`street-people.ts`). Once a stretch has fallen the only things that come up out of the dark are tentacles ending in an eye or a mouth (`plunge/rising.ts`), each a stalk `STALK` (102) long whose crest waits `RISING.deep` 150 under the floor and climbs `RISING.crest` 30 over it in `period` 24 s, so it is seen coming up out of the bottom of the canyon, drawn only over fallen ground. The pavement is dark and cool (`walked` in `town.fragment.wgsl`), never gold. The street lamps' light on pavement and paved ground is desaturated and a third as strong, and the ground's pools are steel, cyan or magenta, never amber (owner, 2026-12-27).
- **The alley and the climb (plan 07, owner 2026-12-21):** the alley is `ALLEY.south - ALLEY.north` 8.75 wide (`SPREAD` 5.25, a whole number of the cubes' grid: the climbed and next buildings stand that much further south; `ESCAPE`, `PIPE`, `UNIT`, `CABLE`, the ways, the pit's middle and `KEPT`, the shader's `PIT_S`/`KEPT`/`ALLEY_SHADE` follow), darker (`ALLEY_SHADE.dark` 0.14, mirrored in `chunks/alive.wgsl`), with drainpipes, stacked crates and a puddle that holds the lamp's light, all kept to the walls. The `escape` way is the **ladder** up the first landing's end (`LADDER`, a `climb` move), then the **stairs**, a flight a storey, the last to a step short of the roof edge, which is vaulted (`roofs.ts`); no ladder from the top landing. The ladder stands in the outer lane at the first landing's near end (the inner lane's flight and the second's height leave your head clear). **Nothing moves because of the mouth until the second roof:** the climb (`chase4`) and the first roof (`chase5` until `landedOnSecond(u, s)`: over `ROOFS.next`, or across the gap to the third by the ledge) hold the bursts at the pursuer (`quietAt`), no maw is scanned, and the pit's clock (`pit`) begins at the landing, when the two mouths of `chase5` burst in turn (`after` 0.15 and 1.6 s from it, `mouth.ts`); later legs run as before. The glance down at the pit (`SIGHTS.pipe`) is gone from the climb.
- **Each thing in the chase is an object (plan 07, owner 2026-12-28):** a way one comes for you is a class (`plunge/lunges.ts`: `Pounce`, `Rush`, `Thrown`, `Slide`, `Block`, `Perch`, `Drop`, shared `Aim`), each saying where it is (`place`), how its clock runs (`waiting`, `done`) and what a blow, a kill or the end of its fight does (`struck`, `released`, `stops`, `lands`, `attacks`); `Pack` holds them in a map and never asks what kind one is. Numbers sit in `plunge/encounters.ts` (`pack.ts` re-exports them). The small behaviours are composed, not rewritten (`entity/timers.ts`: `Stopwatch`, `Ease`, `Cooldown`: the pursuer's roar, the arcade doors' marks), and no two bodies stand in each other (`entity/spacing.ts` `keepApart`, `PACK.body` 2.4: a fight's is held, the pack gives way). Not yet converted: the crew, the hurls, the husks and the street's other clocks (`StreetSet` `alive`, `falls`, `span`…) still hold their own.
- The pack starts at `HUSKS.opening` and grows. Each chaser killed buys time before the grab;
  with none left they cannot catch you. `cd` never needs a kill.
- The **power glove** carries FOUR NINES' **sudo grant** (owner, 2026-12-09): turned in for at the
  counter, else VESPER grants it at `turned`. No hand is ever drawn: only its beam, in the visor
  (a 3D cone is invisible seen end on).
- `sudo pkill husk` (or `killall`) then re-authenticates for `HUSKS.cooldown` seconds of wall
  clock, not the slowed world's (`Processes.step(dt, real)`). `sudo kill <pid>` is never held.
- The fall's lash wants `sudo kill -9 lash`; the bare form counts too (4 s to type).
- **The fall in legs (owner, 2026-12-12):** `FALL_LEGS` (edge, chasm, maw; one `QUICK` event each,
  times unchanged) on the one clock. `fallingDebris(t)` is a seeded helix of cubes spinning down
  round you (24, 48, 80 by leg); `FALL_BODIES` are the city's cars, blocks and people (capped by
  `BODIES`) dropping to the maw, gone when swallowed. Nothing nearer the eyes than `FALL_CLEAR`.
  `StreetSet.fallStream` hands them to `engine/effects/particles/debris.ts` (`debris` shader). Reduced
  motion freezes the swirl's motion, keeps the bodies. Your boots are seen kicking below the view.
  Each attack is seen falling beside you first (`attackCompanions`), then flies by `attackAt`.
- **Time to type (owner, 2026-12-11: it was too fast):** 16 s to choose a way (`LEG_SECONDS`);
  windows (`FIGHT_SECONDS`): pounce 3.5 s, strike 3 s, swarm 5 s, block 4 s.
- **Choosing a way (owner, 2026-12-07):** while ways are offered the world runs slow
  (`PACE.choosing`), the view darkens cold (`Visor`) and sound muffles (owner, 2026-12-08: it
  must be felt), each way has a crosshair (`WAY_AIMS`, the `aims` of the visor; off the
  view, a chevron at its edge), and typing `cd <word>` turns the head to it. The story owns the
  pace (`paced` fact → `opening.paced` → `WorldHost.paced`, eased); the leg's own clock
  stays on the wall's time. Never slowed under reduced motion.
- **Leg 6, the wreck (owner, 2026-12-10, reshaped 2026-12-21, plan 08):** its ways are offered from the edge roof as the train
  brakes over the arches (`waits`), which glitch away first (`SPAN`). The front car stops **flat**
  (`WRECK.angle` 0) over them, hung from the second. `cd train` leaps onto its roof (`landOn`, from
  the first `leap` of `city.moved`), you run the glass roof (`BREAK`, a pane in `street-glass.ts`),
  and the one that follows **pounces** (`CAR.landing` after you land): the car dips and shakes
  about its hanging end (`SHAKE`, `shakeAt`, a capped pitch through `tilt`; the visor flashes and you
  jolt once, `FrameSystems.landed`; under reduced motion a dip only, no flash). The glass gives
  way (the move's `breaks` → `board()`), shards fly (`glassShards`, the debris emitter) and you
  drop into the aisle, get up (`CAR.getup`), and only then does the car slide back (`slideAt`,
  `slidingAt`). The head turns into the maw below the car's end (`TURN_LOOK`, in `sight`), and
  you run up the aisle at `TREADMILL.share` of a run (`LABOURED` in `moves.ts`) while the car takes
  the floor back: your net speed over the ground (`netSpeedAt`) is small, forward, never still.
  You leap off its back end into the second car (`OFF_CAR`, a long slow leap, `moves.ts`) and look
  back at it falling (`LOOK_BACK`). `TrainRun.node` names where you are in the plan's graph
  (`WRECK_NODES`: ONTO … LAND). The feet ride it (`onFallingCar`: dip, then slide; faded out across
  the leap off). Not boarded, it goes as you leave (leg 7); a later world finds it gone.
  `gantry`: down the shed, along the ledge, up the steel stair, under the girder. `door`: the roof
  hatch and the stair.
  **The aisle's fights (plan 08):** the run holds mid-aisle (`aisleHoldAt`, `AISLE.hold`) from the glass giving way until the
  car's three fights are down, struck or gone (`ChaseAisle`, `chase-aisle.ts`; never under reduced motion, where none come).
  The first comes once the car has slid and the head has looked into the maw (`AISLE_FIRST`): one **climbs** the car, up out of the
  dark over its back end (`Climb`, `CLIMB`; a `climb` fight, `sudo kill <pid>`), then, a gap (`AISLE_GAP`) after each, two foes
  stand in the aisle ahead (a `block` fight with `foe` 0 and 1, `Pack.stand`, deed `aisle`, at `AISLE.foes` units ahead,
  the world all but stopped). All three are locked by the visor and dissolved as in the chase (`incoming`, one slot). The deeds
  name the graph (`TrainRun.fight`: `WRECK-TENTACLES` while the climb is on, `WRECK-TREADMILL` after, `WRECK-FOES` once a foe
  stands). While you are held the car hangs, eased to `SLIDE.hold`, juddering, tipped a little; it falls only once you have
  left it (`slideAt(t, left)`). In the look back three of the pack ride it down (`Ride`, `RIDERS`, `StreetSet.carRiders`,
  `carried`: not pushed from you, not dropped over fallen ground) until it is gone into the maw (`RIDERS.gone`, before
  `LOOK_BACK` ends, tested). Across its roof the eyes never snap: what draws them to the next move eases in after the last
  one ends (`LOOK_EASE`, tested in `moves.test.ts`). **Not built:** no extra tentacle guys climbing for show beyond the one
  that comes for you; the riders are three of the pack, not a separate crowd.
- **The pit (owner, 2026-12-10):** once you are on the roofs (leg 5, `look: 'pit'`) the quarter's
  floor and everything low on it is sucked into the dark from its middle (`PIT`, `inPit`,
  shader `sucked`): yanked, wound in, tumbling. It keeps the three roofs, the shed and the steel
  stair (`KEPT`); the ledge along the arches (`LEDGE`) holds until leg 7.
  Running across, the head glances down into it on the longer roof stretches (`SIGHTS` in
  `moves.ts`: `pipe`, `ledge`, `cable`, `door`), unless a move holds the eyes more.
- **The first three fights charge in from ahead (owner, 2026-12-27):** in `chase1`–`chase3` the one that pounces or rushes sets out `CHARGE.from` 56 ahead of your feet (in the haze, the way you run) and closes on you over the fight's own clock, ending `ENCOUNTER.clear` off, never nearer; its tentacles whip harder as it comes (`Chaser.whip`, `writhe`'s reach). Later legs (roofs, stairs) keep the leap from behind. Unseen.
- **Fights (owner, 2026-12-09):** one in every leg (`FIGHTS` in `script.ts`, drafts: 1 pounce,
  2 strike, 3 ambush, 4 strike, 5 swarm, 6 pounce, 7 ambush then swarm; `fight.ts`, diagram in
  `machines/watcher-and-fight.md`). Coming, the slow of choosing breaks; in the window the word
  (`sudo kill <pid>`, `strike`, `sudo pkill husk`) is shown; missed, signal is lost (the snow
  globe spares one); `cd` evades; under reduced motion none comes.
- **One in your way (owner, 2026-12-10: killing is part of the run):** legs 2, 4 and 6
  (`BLOCKING` in `script.ts`, lines are drafts). Partway down whichever way you run, a husk stands
  at that way's spot (`BLOCKS`, `blockOf` in `moves.ts`; only on a run stretch, never the falling
  car; `swing` goes over). The world all but stops (`BLOCK_PACE`); `sudo kill <pid>` (or bare
  `kill`, `pkill`, `strike`) clears it; missed, signal is lost and you go through. It appears
  `BLOCK_LEAD` seconds early because the world takes about 0.25 s to slow. With the world stopped
  your arms keep real time (`STOPPED` in `app/host/host.ts`), or they hang mid-stride over it.
- **Danger (owner, 2026-12-10, phase 4):** the lens widens at a run and kicks through the air
  (`player/head/lens.ts`); a landing shudders (`shake`); the visor's edges pulse red as signal
  falls and flash on a hit (`danger.ts`, `Visor.svelte`); the chase music builds leg by leg
  (`driveOf` → `BandState.drive`) and drops out over the leap onto the train (`city.moved` →
  `hush`); the pack presses nearer and faster each leg (`pressed`). Under reduced motion: no
  kick, shake or pulse.
- **Later, worse:** each leg's fights are quicker (`quicknessOf`, to 85% by leg 7; the pack's leap with them); the
  picture tears more often as signal goes (`tearOf`); a heart beats under the music below 85%
  signal (`heartbeat`, the `heart` effect).
- **The alley (`chase-alley.ts`):** leg 3's shared stretch to the climb, closed in overhead, grimy at its
  walls, dark (`ALLEY_SHADE`, the `town` shader's `alleyShade`) but for one failing lamp
  (`ALLEY_LAMP`) and eyes in a doorway (`ALLEY_DOOR`); a husk waits on a ledge (`ALLEY_LEDGE`) and
  drops in behind you as you pass under (`Pack.perch`, `drop`).
- **Moments (`spectacle.ts`, owner: one a leg):** a hover car low across the street (leg 1), the stall's sign bursting
  (2), a transformer bursting (3), a drone up the canyon (4), a hover car close past the roof (5),
  the arches' lamps blowing (6), the canopy lights blowing (7); on the wall's clock;
  the head turns to each (`lookingBack`, `MOMENT_HELD`) unless a move or a pouncer holds it.
- The station: walk the platform between the gates and the train (`CONCOURSE`), and pass the
  gates between their units (`between`).
- Portal: voxel rim, shader inside (owner, 2026-12-05).

### The ride in (about 35 s)

```mermaid
flowchart LR
  build["train builds round you,<br/>people aboard"] --> town["to the window:<br/>town below"] --> city["city rises far off,<br/>line bends"] --> tunnel["tunnel: back<br/>into the car"] --> stop["ON-CALL"]
```

- The head is scripted (`rideGaze`/`RIDE_LOOKS` in `stands.ts`). The warp hides the first 3 s.
- **The welcome tower (owner, 2026-12-17):** `WELCOME` in `entrance.ts`, well out along the line
  (before the bend), tall, on the city's side. Its sign (`welcome-*` in `SIGNS`, `on: 'ride'`, `faces:
'oncoming'`: only while riding) reads WELCOME TO / THE PANOPTICON / a subtitle, large and level on a
  dark billboard standing 14 out from the tower on arms (`WELCOME_FACE`: wider than the tower, clear
  of its wall), with seven small lamps at its foot shining up its face (`welcomeLamps`, `Beam`s in
  `StreetSet`, only while riding). The sign faces `+u` as the left-wall signs do (`faces: 'across'`);
  a sign's `out` is behind its face, so the other way is culled and unseen. The eyes are
  drawn round toward it from 18 s, go up to its top once it shows (`WELCOME_SEEN`) and follow it
  as the train runs by (`welcomeLook`, from geometry: move the tower and the look follows).
  `rideGaze` joins its keys with a monotone cubic (`smooth`): the pace carries through each key.
- **Your hands (owner, 2026-12-10):** as they come together the head dips and the arms come up and
  turn over (`HANDS`, the `wake` arm act). Not under reduced motion.
- **The car rocks (owner, 2026-12-10):** `rockAt` (`train.ts`) throws the eyes about with speed,
  knocking over each rail joint, still once stood. The passengers sway and glance about with it
  (`passengerStances`).
- The train builds in its own frame (`trainBuiltAt`); the city builds slowly from the harbour
  (`RIDE_STAGE`), whole before the tunnel. Air and fog banks are thin only in the open (`RIDE_AIR`,
  `RIDE_BANKS`; owner, 2026-12-11: far things must be made out).
- Nothing on the city's side of the line stands as high as your eyes (tested), except by the
  tunnel mouth: `entrance.ts` (the building the line runs into, relief and setbacks, `TOWERS`
  rising to it; owner, 2026-12-08: not flat). The backdrop blocks the train comes at have backs of
  their own (`outward`, `BACK_INSETS`). All in the street's skin, so there from far off.
- The bend must stay clear of the station, tunnel and wreck (`BEND.from`), under 18°.
- **Across the water (owner, 2026-12-10: the distant city just a city):** a suspension bridge the
  ships pass under, ramping down into the town and into a far shore (a bridge goes somewhere;
  owner, 2026-12-11) with five tall towers. It is built only as the
  train comes up on it, from the town end outward (`sinceBridge`, `WATERFRONT_BUILD`) (`city/metropolis/skyline/waterfront.ts`). While the ride stages the
  city, the game's own pieces are not built (`Metropolis.ours`: our ground and ways, door
  frames, pods, lots, tendrils).
- **The circuit skyline (owner, 2026-12-11)** (`city/metropolis/build/circuits.ts`): 24-odd giant parts
  (processor, memory, capacitor, dies, coil, transistor) beyond the far shore, bigger farther
  back, outlined in light so their shapes carry through the haze. The walked wards are unchanged.
  All must be up before the tunnel (tested).
- **Ads come on as the build reaches them (owner, 2026-12-11)**, never before: a line, a flash,
  two stutters (`engine/effects/light/ignite.ts`). The city's holograms by its staged build, the town's
  as it is laid ahead (`sinceLaid`), the street's holograms and neon signs by the arrival's build.
- `approach.ts` is its own skin, drawn on `ride` and `platform` only: packed to its quay
  (`TOWN.coast`), with trees, adverts and `holograms.ts`.
- Passengers are jointed people (`engine/voxels/figures/person.ts`) held in a pose, `aboard` (carried like
  the train), none in your window or way out.
- Your bay is one pane, so no edge crosses the view. In the wreck the front car's panes dip with it and go with its glass roof; the second car's stay.
- The town is a computer: processors, memory banks, capacitors, stacked dies, a few houses, on a
  `Board` ground; behind you they grow taller toward the city.
- It is laid ahead of the train (`AHEAD`, `ahead` chunk, `LatticeSkin.setFront`): keep `lead` small
  enough to be seen building.
- The far city is raised by the train's clock (`RIDE_STAGE`, `StreetSet.staging` →
  `CityRealm.raise`), not by the arrival's build; a test keeps it unfinished when first looked at.
- `landmarks.ts` hides a clock tree, register file (x0 dark), five-stage pipeline, systolic array,
  caches, disk, gates, and "HELLO, WORLD" in ASCII lamps along the quay. Never name them on screen.
- To be made out from the train (owner, 2026-12-10), each stands on a dark bed rimmed in light,
  tipped up toward the line (`lifted`), and plots between it and the train are laid flat
  (`overlooks`). Make a piece of lit materials: unlit ones vanish into the fog. A phone's narrow
  view catches only their edges.
- The conductor: `announces` on a beat (`script.ts`) → `Story.announce` sends each once, at its
  moment, as a `conductor` call (`message`), drawn and voiced by the avatar system
  ([face](face.md)). There is no separate conductor box.

## After (`visit/later/`)

**Kept as it was until redone.** The crew (VESPER, ORIN) rescue you to THE LEAK (not a `cd`
destination), drill you on evading the Watcher (practice costs nothing), then `valgrind` finds
you and you run the causeway (`shore.ts`) to the harbour. Outside the city you only ever stand
and walk on ground. The `round` drill's meter is in `Comms.svelte`, on `kit/stealth`'s sweep.

### Told beats drawn (`later/told.ts`, pure)

```mermaid
flowchart LR
  round["safehouse round"] -->|"story.beat"| sweep["searchlight sweep, 6 s"]
  drone["safehouse drone"] -->|"story.beat"| dive["drone dive, 3.5 s"]
  quick["flee quick opens"] -->|"opening.threatened"| causeway["wave / drones / beam, 4 s"]
```

- Each plays once as its beat (or quick-time event) begins, from phase 0 to 1, and is gone by its
  end; any other beat, a skip or `setActive(false)` clears it. Reduced motion holds one still frame.
- Safehouse: one `Beam` (`SafehouseRealm.lampTold`). Causeway: `CityRealm.threatened` draws the
  wave and drone bodies in the `city-told` skin and the drone lamps and the eye's beam as `Beam`s,
  placed from the eye (`seenFrom`) toward the harbour.
- The story emits the `threatened` fact when a quick-time event opens (any attack; realms draw
  those they know: `wave`, `drones`, `beam`).

## Push and pull (owner, 2026-12-09)

- A beat may carry `counter`s: other voices that cut in `at` seconds after it starts (the `Story`
  sets each as a new message; `Comms` queues it).
- In the run (`stir`, `chase1`-`5`, `cliff`, `fall`) VESPER and ORIN, shown as unmet (`???`, a hooded
  shape with a burning "?"), tell you the way, and the Watcher counters each time. They are
  `unmet` until `safe`, where VESPER introduces herself.

```mermaid
flowchart LR
  beat["Beat.way / Counter.way"] --> advice["Story.advice: way → speakers"]
  advice -->|"offered { tones }"| cross["Visor crosshair --tone"]
  advice --> btn["offer over the prompt, with who"]
  advice --> word["Call: way word underlined"]
  run["cd <way>"] -->|"Watcher advised it"| lure["strike(true)"]
  run -->|"Beat.replies[way]"| reply["the other voice answers"]
```

- **Colour = who points down it** (`designOf(who).accent`): VESPER amber, ORIN cyan, the Watcher
  red; two voices on one way split the ring. No one pointing: the old red.
- **The Watcher's way is a lure**: a real way of the leg that the crew did not name. Taking it is
  the strike (jolt, signal lost, thrown on): it costs, never locks.
- **chase3 is the split**: VESPER names `shotengai`, ORIN `arches`. Both run; the one you did not
  follow answers in a line (`Beat.replies`).
- `advice` clears when you run. Pointing down a way is only data: `Beat.way`, `Counter.way`.

## Behind the shutter, and the fall (owner, 2026-12-17; `visit/street/plunge/plunge.ts`)

```mermaid
flowchart LR
  smash["cliff: something flies in<br/>and smashes the shutter"] -->|cd shutter| alley["fall 0-3 s: run the alley<br/>(breach.ts)"]
  alley --> drop["the floor ahead drops;<br/>you stop and teeter"]
  drop --> p1["part 1: land, run up,<br/>fight, leap"]
  p1 --> p2["part 2"] --> p3["part 3"] --> rift["through: the portal opens<br/>under you"]
```

- **Smash:** a flyby then a burst on the `cliff` beat (`spectacle.ts`), arriving as the shutter holds
  (`SHUTTER.hold`). The shutter's clock stops at `SHUTTER.cap` until you go in, then runs on with
  the fall's, so the building and the city beyond wait (`SHUTTER.after`, `CLIFF.at`).
- **Alley:** `breach.ts` (walls, roof, strip lights, a floor of fine cubes with a painted line,
  clear of the gate's body: `inBreach`). The shader drops the floor in two sweeps (`BREACH`): beyond
  `edge` from the far end in, then from the edge back under you at `last`. You rock on the edge
  (`plungeRoll`), then fall.
- **Three parts** (`PART`, `LEG_SECONDS`): fall `air` onto a platform that falls slower than you,
  run up it, hold its top while a `QUICK` attack comes (the word is the fight), leap for a green
  portal that sinks away (`friendlyAt`). Platforms and portals are movers (`plunge-stages.ts`), drawn by
  one swarm (`street-plunge`); each platform runs a different way (`LEG_DIRS`) so the fall stays in
  the chasm. The body moves with it (`plungeMove`: fall, climb, leap).
- **No sky** while falling (`noSky`, `Rendering.setSky`).
- Never: a part that locks you in; `skip`, `ghost`, `blackout` and `/resume` still work.
- Not built: voxels shed from the shutter, a spiral pulse in the rift, the platforms' own look
  beyond plates and edges.
- **One mouth, behind you, coming down (owner, 2026-12-28):** the street has only the mouth that pursues (`MOUTHS` no longer has the ones that broke out ahead in `chase2` and `chase3`; later legs keep theirs). It was too high over the arcade: it now comes down as it follows (`DESCENT`: `drop` 6 by `along` 50, `mouthDrop`, mirrored in `town.vertex.wgsl` `droppedBy`; its tentacles are built higher so they clear the road once down). It is `radius` 7 in few large cubes (street mouths: `size` 1.5, five tentacles `streetLong`, one mid-tentacle eye, little lip rubble, eyes finer than the gum) so teeth, lip and eyes read. It is never nearer than `ENCOUNTER.clear` to you and is let over every way (it is the gap behind you). At the turn into the alley you look back and it tears down the road through where you were (`PASS`).
- **The first fight comes from behind (owner, 2026-12-28):** `chase1`'s first pounce or rush sets out `CHARGE.behind` 34 back of you, in the street between you and the mouth (never under the arcade: not past `FIRST_FROM`, 20 short of it), attacking; `chase2`/`chase3` still charge from ahead. `Pack.pounce`/`rush` take the signed distance along your way.
- **The street mouth redone (owner, 2026-12-28: "terrible; defined teeth, match the tentacles"):** `streetJaws` in `mouth.ts`: one clean band of gum, then two rings of separate fangs (`STREET_RINGS`: 6 long and 4 short, owner 2026-12-28 "way too many teeth"; each a spike tapering to one cube of `TOOTH_CUBE` 0.75, a clear gap between every two), five tapering feelers of the same fine cubes as the people's tentacles (`FEELERS.streetThick`), the gum lit like their skin (`GUM_GAIN` 0.75). The great mouth keeps its three rings.
- **Tentacle people bend all the way along (owner, 2026-12-28: "too many rigid voxels"):** `SEGMENTS` 8 joints of `CUBES` 2 each (was 4 of 4); a `rest` bend is written for four stretches and shared by the joints in each; the wave runs down the whole length (`turned.ts`).
- **The mouth roars (owner, 2026-12-28):** `Pursuer.roars` → `city.roared` → the `roar` effect (a deep wet growl, then its teeth shutting ring by ring): first `ROAR.first` 1.2 s after it is behind you, then every `ROAR.far` 7 s down to `ROAR.near` 3.6 s as it closes; none under reduced motion or while it is hidden. Unheard here: levels are a draft.

- **Chase feel (owner, 2026-12-28, plan 12 follow-up):**
    - **Fewer teeth:** the street mouth has 6 + 4 (`STREET_RINGS`), the face and the great mouth 12 / 9 / 7 (`MAW.rings`, mirrored in `monolith.fragment.wgsl`, tested), so each tooth is told from the next.
    - **The red ripples out of the mouth** (`chunks/alive.wgsl` `aliveFor`, `ALIVE.mouth`): the city goes red outward from the mouth over the arcade's doors, in every direction (up the walls too), not as a sheet down the street; `aliveCrest` lays a hot rim on the front as it passes (`town.fragment.wgsl`), so the front is seen travelling. Speed and ramp are as they were (`ALIVE.speed` 12, `ramp` 3).
    - **The next fight follows the jump:** hurls on a run come late in it (`hurl.ts`: one at 0.55 to 0.7 of the run, two at 0.3 and 0.7), and the next leg's fight comes sooner (`FIGHTS`: `at` 0.6 to 1 s).
    - **The pounce stays in the view's height** (`POUNCE.high` 1.5, was 4): the shot and the head no longer look up into the sky for it. The city's lash (`LASH`) crosses low and in front, at chest to eye height, so it is seen.
    - **The helpers' kills dissolve in their colour:** `Crew.cleared(slot, who)` → `FightFx.clear(slot, who)` → a `Dissolve` of their own in `StreetParts.crewDissolve` (VESPER orange, ORIN blue), the same voxel shader as the deck's. They clear more: `CLEAR` first 1.5 s, then every 1.4 to 2.6 s, 12 to 80 away. Their lasers are drawn over-bright (`LASER_GAIN`), wider (`LASER.radius` 1.5) and longer (`fire` 0.4 s, `fade` 0.5 s).
    - **Stories:** `Tentacle people` (four forms, `whip` and `speed`) and `Mouth, gnashing` (the pursuing mouth out and close) in `visit/street/_stories/Street.exhibits.ts`; `Street: tentacles` and `Street: mouth N` (structures) stay.
    - **No 360, no glitch on a kill (owner, 2026-12-28, after `cd stall`):** `Follow` never turns the head round by more than `LOOK_MOST` 2.6 rad short of an aim (`easing.ts`): something that crosses behind you and goes on forward was followed the long way round, near a whole turn (about 280° in the test). A killed one hangs where it was hit in the world (`Lunge.frozen`, set in `Pack.stop`), not carried along as you run on, and the pack falls back by the kill over `PACK.knocked` 0.4 s, not in one frame (`Pack.push`).
- **Closed (owner, 2026-12-28): plans 07 (alley and climb) and 12 (chase fixes) accepted as reviewed.** Left open, not built: sound for the fliers' shots; the crew, hurls, husks and the street's clocks are still not on the encapsulated objects (plans 13 to 19 review them); the run's `pnpm verify` (e2e, repo-wide lint after the last fixes) was not run before closing, and the visual changes of both were judged by the owner, not by captures.
