# The city

[Documents](../README.md) · States: [machines/city.md](../machines/city.md) · Engine: [city-system.md](city-system.md)

```mermaid
flowchart LR
  topo["sims/topology"] --> plan["metropolis/nav/plan.ts (pure layout)"] --> realm["CityRealm<br/>metropolis/metropolis.ts"]
  live["sims/system/live.ts"] -->|"state per frame"| realm
  nav["metropolis/nav/nav.ts<br/>landmarks, links"] --> walk["avatar.ts on kit/waypoints"]
  hub["hub/: journey + puzzles"] -->|"gate, rising ground"| realm
  ambush["ambush/"] -->|"exposure.ts"| realm
```

## The realm

- `CityRealm` (`metropolis/metropolis.ts`) draws the city; what it reads and does about where the
  eyes are is in parts it owns: `CityView` and `CityRig` (`cityrig.ts`: where the eyes are, the
  camera), `CityMarkers` (`markers.ts`: sights, labels, picking), `EyeWatch` (`watch.ts`: the
  tower's eye and the hunt), `Atmosphere` (`atmosphere.ts`: fog, lanterns, searchlights),
  `Construction` (`construction.ts`: how far it is built and undone) and `wardsNear` (`near.ts`).

- Everything that moves comes from the live engine: dead machines go dark, slow ones glow,
  leaders wear beacons, a cut bridge breaks.
- Words: `go`, `walk`, `run`, `stop`, `climb`, `enter`, `look <ward>`, `listen [section]`,
  `fail`, `repair`, `map`. The east region is walkable (`WALKABLE`); the west is only looked at.
- **Every move is a waypoint** (`kit/waypoints`): `go`, `run`, `climb`, knockback, and the map's
  jump all end at or pass a landmark, and each landmark is in a ward. The ward you are in is the
  last waypoint's, never read from where the body is (`serve.ts` `here`). Each one passed, reached or
  put at tells `city.stood { ward, node }` ([diagram](../machines/city.md#avatar-walking-the-waypoint-mesh)).
  A new visit's `reset` is silent. `look` and the shell's `focus` move only the view, not the body.
- `listen` makes the pulses throb on the first street of the way (`city.signalled`).
- `cd <section>` goes straight in from anywhere (once the opening is over).
- The tower is colossal, its top lost above: keep views low and looking up, the city well under
  it, far gate names larger (`labelScale`). Its stand is 12 back along the approach (`STAND_BACK`
  in `tower-town.ts`) and looks at the bays (`TOWN_LOOKS`); the summit is a ledge on the tower's
  city side with its back to the stone (`towns.test.ts`: no tower stone in its view).
- Stands are judged from their view: `inFrame` (`engine/cameras/head.ts`) in `towns.test.ts` proves
  the Edge, Cache Market, Tower bays and the Canals' channels are on screen at 1600x900 and 390x780.
- Yards and Bridgehead stands show their subject, not the bays: fog swallows anything past ~30
  paces. Yards: on the yard's own deck (`YARD_STAND`, `YARD_LOOK`), the near stacks in frame
  (`stackCorners`). Bridgehead: on a deck north of the relay house (`BRIDGE_STAND`), the north
  pylon's foot in frame (`pylonCorners`); its stand is not west of the bays, and `doorRide` has a
  detour round the works for it (`nav.ts`).
- `intro` plays the arrival cinematic (`metropolis/life/intro.ts`, pure); any key skips; a stalled
  viewport abandons it so the terminal is never locked out.
- Heavy scenery is built in a worker (`scenery.ts`, primed by `primeLinks`).

## What is drawn

| Thing              | File                        | Note                                               |
| ------------------ | --------------------------- | -------------------------------------------------- |
| Wards              | `towns.ts`, `*-town.ts`     | `town` shader; solid to walkers, decks are ground  |
| Building kit       | `engine/voxels/facade.ts`   | Also the street's; `farBuilding` is the coarse one |
| Ward parts         | `ward-kit.ts`               | Grid, row, deck, brackets, footbridge, crane       |
| Tendrils, country  | `spires.ts`                 | Ways between wards; spires only round the city     |
| Section doors      | `portals.ts`                | 5; lit mouths; a click runs `cd`                   |
| Other machines     | `pods.ts`                   | 42; state from a storage buffer, never rebuilt     |
| Vitals             | `sims/system/ops/vitals.ts` | Hot key, barges, term rings, new crown: see below  |
| Streets and pulses | `streets.ts`, `pulseCells`  | One skin per busy street                           |
| Rock and shore     | `citadel.ts`                |                                                    |
| Outer wall         | `rampart.ts`                | Three tiers and bastions round the walked side     |
| Ceiling            | `cloudCells`                | Masses adrift, no cloud layer                      |

- **Ward palette:** warm white, steel, rust and brick (`chunks/palette.wgsl`); red only for fault
  and menace; amber (sodium) only for a slow machine. No blue, green or purple glow in a ward
  (`engine/shaders/palette.test.ts`). A zone is shown by the shape of its pods (`ZONE_MARK` in
  `pods.ts`: belts for a, b, c; ribs for the west), not by colour. Not yet in `look`/`ls`.
- **Three owners of colour** (owner, 2026-12-14): see [rendering](rendering.md#three-owners-of-colour).
- **Ground rising** also throws spray where it comes up (`SprayEmitter.splash`, a pool of 90 in our
  light; none under reduced motion) and tells `city.rose` (`riseEvents`, `RiseThrottle` in `terrain.ts`).
- Every ward's buildings are drawn however far: they are the skyline.
- **Two cities** (`era` machine in `Metropolis`, `eraAt` in `app/host/arrival/arrival-era.ts`): the _metropolis_
  has no tendrils (`lattice`) and no far country (`wild`, `colossi`) and stands from the train to
  the fall; the safehouse beat swaps in the _necropolis_ while the city is out of sight, so the
  warp back finds it built. The rock and tower (`citadel.ts`, uniform `necro`) are the necropolis's floor and landmark: not drawn in the
  metropolis at all (the wards stand on the sea): no veins, slits, cinders, maw, red circuit traces or red tide foam; its bays' cinder walls are plain wall until the street's mood
  turns (`town.fragment.wgsl`), and what the game walks and reads the city by is not shown (`showOurs`: pods, the wrecks and buoy, our ground, ways and lots, the doors, the wards' roads and pulses), nor is the tower's drawn eye (`hostEye`, none in the metropolis): it is only a view. No beat (free play, an admin jump to the city) is the necropolis.
- **Tendrils are bodies, not lines:** `tendril()` takes a `TendrilDetail` (`engine/voxels/lattice/lattice.ts`):
  thick `root`, `sinew` strands round the root, underside `barbs`, `pits` (gaps in the skin, dark
  between the cells) and a `hook` tip. `spires.ts` sets three presets (`MAIN_`, `BRANCH_`,
  `WILD_DETAIL`); all stay high over the streets. All one kind, in the ward's red. As the hunt
  closes (`huntLevel` → `LatticeSkin.setMenace` in `metropolis.watch`) a band of light runs
  root to tip: light only, no cube moves.
- The outer wall is open at the harbour's end (the way in). Its gates are cut from the boat lanes
  and road decks, so a new lane or road opens its own; a test keeps ways and stands clear of it,
  but `nav` does not route round it. Move a ward and check `RAMPART.line` still holds it.
- `quiet` (the tutorial's beats): no tendrils or country; `app/host/hunt-rig.ts` shows no eye, beam
  or drones. The sky follows `calm()`.
- A `District` may stage the city's build (`staging`) and set the fog (`air`): the train does.
- **Lanterns are lit** (owner, 2026-12-17): the `town` shader draws a white-hot heart, a gutter and
  a warm face; `Metropolis.lightLanterns` lights the 16 nearest the eyes (the build has reached) as
  point lights on the towns (`lanternsOf`, `LANTERN`). Out one by one as the world turns.
- Life (`traffic.ts`, `searchlights.ts`): cars on the road decks; boats and shafts of light while
  calm only. Boat lanes stay clear of wards, the causeway and the town on the way in.
- **Vitals** (`Live.vitals`, read each frame; none while `quiet`, each false unless the state is real):
  a hot key (`Cache.hottest`: one key over 40% of lately-read keys; `Live.skew(share)` makes one)
  heats that cache's pod and thickens the pulses of the ways at its ward; the log's barges
  (`BargeFleet` in `traffic.ts`, canals and outbox) are one a partition, slowing as its slowest
  store falls behind and standing with a red lamp at `STUCK` records, plus one moored per dead
  letter (up to 4); two rings on the tower (`ringCells`, `Kind.Term`/`Lease`, state in the pods'
  last slot `SIGN_SLOT`) light a segment per control-plane term and per lease epoch, flaring on a
  new term; a new leader's crown flashes (`FLASH`, 2.5 s) and a slow pod's glow stutters.
  Storybook `stage/City signs` (`Signs.stories.svelte`) shows each one happening.
- The sea is the block ocean throughout (`ocean.ts`): blue and low while calm, with boats and
  `holograms.ts` over the wards; turned, the full swell.
- The tower's face is the Watcher's maw (`engine/voxels/figures/maw.ts`, drawn in `monolith.fragment.wgsl`): its tiers step back behind it, and a test keeps its stone out of it.
- Bridgehead builds pylons round the bridge, never the bridge: that stays live, so a cut shows.

How a ward is made is in the structures of `visit/city` (see Storybook, [storybook.md](storybook.md)).
Check captures at both sizes after moving a landmark, door or building.

## The journey (`hub/`)

```mermaid
flowchart LR
  c1["causeway<br/>mount"] --> c2["lift<br/>unit Requires"] --> c3["gateway<br/>ss, curl"] --> c4["ledger<br/>quorum 2 of 3"] --> c5["canal<br/>stuck consumer"] --> c6["yards<br/>replay"] --> c7["tower key<br/>chmod, ssh -i"]
```

- A puzzle (`kit/puzzle`) states what the world must look like, never the keys. The last step is
  the goal. `hint` climbs a ladder; `skip puzzle` and `ghost` pass.
- The puzzle's machine (`box.ts`) is pure; it uses `/etc /mnt /dev /var`, never résumé
  paths.
- A solved way **rises out of the water** (`terrain.ts`): near the walker it stands, behind it
  sinks. The hub writes `rising`; the city only reads it. It sinks while you wait at a door.
- `city.go` asks `journey.gate`; `cd` is never gated.

## On the way (`ambush/`)

- Eye on lift, ledger, yards; drones on gateway, canal, keyway, and the causeway's far half
  (`CAUSEWAY_AT`). That last is `later`: held until another stretch has been met, so the first
  crossing stays clear. First of each hunter always, then `CHANCE` 0.6, and every third at the
  latest (`GUARANTEE_EVERY`). Only walking is interrupted.
- Harder than `cd` trips, which keep the shared rules: the eye's clear spell is 3 s (`WALK_SWEEP`),
  the answer window and the drone's dive warning are two thirds of the usual (`WINDOW`).
- Eye: **moving** while it looks is challenged; standing still never is. Drone: dives at once;
  `hide` works under cover.
- Lose to the eye: signal and back a landmark. To a drone: signal and a moment reeling. Nothing
  shuts. Ghosts and the Watcher's safe spell are never challenged.

## Places (`places/`)

Each section is a `PlaceRealm` that **is** its directory: an object per file.

| Section    | File          | Place                                         |
| ---------- | ------------- | --------------------------------------------- |
| about      | `about.ts`    | The Cortex                                    |
| experience | `archive.ts`  | Flooded hall, a vault per job (**the model**) |
| projects   | `projects.ts` | The Foundry                                   |
| skills     | `skills.ts`   | The Helix                                     |
| contact    | `contact.ts`  | The Signal                                    |

- `focus` walks to a file, `ping` lights it, `markers` are labels (`PlaceLabels.svelte`);
  `Record.svelte` shows the file.
- Labels must stay clear of the crew channel, HUD and terminal.
- **Made of three things** (`material.ts`, a `kind` on every cube; a test counts them): _real_ (the
  clean facade kit), _grown_ (rust, tapering, a dull glow) and _corrupted_ (offset slabs, white
  static). About: built plinths, grown memories. Archive: real at the way in, corrupted between,
  grown at the core (the flood is the seam, `flooded`, with roots through the oldest vaults).
  Projects: built machines, the last gone wrong. Skills: real pods on a grown helix. Contact:
  real masts, corrupted beacons and air.
- **The Watcher hunts you** there (`hunt.ts`, [diagram](../machines/city.md)): `ls` is sensed, a
  `cat` is hunted, `hide` throws it off, the last place corners you. The fight is `cat`, `cd`, `ls`
  in turn, each in `FIGHT.window` seconds. Lost: `place.fought` costs signal (`watcher.scare`) and
  the end's landmark for the visit; won: nothing. No file or command ever locks.
- Not built: the eye and drones are not yet drawn _in_ a place (only the hunt's state and fight
  exist there), and the shell has no `hide` hook into `PlaceRealm.hide` yet.
