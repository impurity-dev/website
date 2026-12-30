# The opening: the chase

[Documents](../README.md) · [The opening](opening.md) · Beats: [machines/opening.md](../machines/opening.md)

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

- **The shot (owner 2026-12-22), a kamehameha:** every kill word (`kill`, `sudo kill <pid>`,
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

- **Runs and hurls (owner 2026-12-21):** each leg is a run then an intersection (`script/nodes.ts`,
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
- **The alley and the climb (owner 2026-12-21):** the alley is `ALLEY.south - ALLEY.north` 8.75 wide (`SPREAD` 5.25, a whole number of the cubes' grid: the climbed and next buildings stand that much further south; `ESCAPE`, `PIPE`, `UNIT`, `CABLE`, the ways, the pit's middle and `KEPT`, the shader's `PIT_S`/`KEPT`/`ALLEY_SHADE` follow), darker (`ALLEY_SHADE.dark` 0.14, mirrored in `chunks/alive.wgsl`), with drainpipes, stacked crates and a puddle that holds the lamp's light, all kept to the walls. The `escape` way is the **ladder** up the first landing's end (`LADDER`, a `climb` move), then the **stairs**, a flight a storey, the last to a step short of the roof edge, which is vaulted (`roofs.ts`); no ladder from the top landing. The ladder stands in the outer lane at the first landing's near end (the inner lane's flight and the second's height leave your head clear). **Nothing moves because of the mouth until the second roof:** the climb (`chase4`) and the first roof (`chase5` until `landedOnSecond(u, s)`: over `ROOFS.next`, or across the gap to the third by the ledge) hold the bursts at the pursuer (`quietAt`), no maw is scanned, and the pit's clock (`pit`) begins at the landing, when the two mouths of `chase5` burst in turn (`after` 0.15 and 1.6 s from it, `mouth.ts`); later legs run as before. The glance down at the pit (`SIGHTS.pipe`) is gone from the climb.
- **Each thing in the chase is an object (owner 2026-12-28):** a way one comes for you is a class (`plunge/lunges.ts`: `Pounce`, `Rush`, `Thrown`, `Slide`, `Block`, `Perch`, `Drop`, shared `Aim`), each saying where it is (`place`), how its clock runs (`waiting`, `done`) and what a blow, a kill or the end of its fight does (`struck`, `released`, `stops`, `lands`, `attacks`); `Pack` holds them in a map and never asks what kind one is. Numbers sit in `plunge/encounters.ts` (`pack.ts` re-exports them). The small behaviours are composed, not rewritten (`entity/timers.ts`: `Stopwatch`, `Ease`, `Cooldown`: the pursuer's roar, the arcade doors' marks), and no two bodies stand in each other (`entity/spacing.ts` `keepApart`, `PACK.body` 2.4: a fight's is held, the pack gives way). Not yet converted: the crew, the hurls, the husks and the street's other clocks (`StreetSet` `alive`, `falls`, `span`…) still hold their own.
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
- **Leg 6, the wreck (owner, 2026-12-10, reshaped 2026-12-21):** its ways are offered from the edge roof as the train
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
  **The aisle's fights :** the run holds mid-aisle (`aisleHoldAt`, `AISLE.hold`) from the glass giving way until the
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
