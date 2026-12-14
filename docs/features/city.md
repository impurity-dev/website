# The city

[Documents](../README.md) · Plans: [voxel-wards](../plan/voxel-wards.md), [ward-views](../plan/ward-views.md) ·
States: [machines/city.md](../machines/city.md) · Engine: [city-system.md](city-system.md)

```mermaid
flowchart LR
  topo["sims/topology"] --> plan["realm/plan.ts (pure layout)"] --> realm["CityRealm<br/>realm/metropolis.ts"]
  live["sims/system/live.ts"] -->|"state per frame"| realm
  nav["realm/nav.ts<br/>landmarks, links"] --> walk["avatar.ts on kit/waypoints"]
  hub["hub/: journey + puzzles"] -->|"gate, rising ground"| realm
  ambush["ambush/"] -->|"exposure.ts"| realm
```

## The realm

- Everything that moves comes from the live engine: dead machines go dark, slow ones glow,
  leaders wear beacons, a cut bridge breaks.
- Words: `go`, `walk`, `run`, `stop`, `climb`, `enter`, `look <ward>`, `listen [section]`,
  `fail`, `repair`, `map`. The east region is walkable (`WALKABLE`); the west is only looked at.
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
- `intro` plays the arrival cinematic (`realm/intro.ts`, pure); any key skips; a stalled
  viewport abandons it so the terminal is never locked out.
- Heavy scenery is built in a worker (`scenery.ts`, primed by `primeLinks`).

## What is drawn

| Thing              | File                       | Note                                               |
| ------------------ | -------------------------- | -------------------------------------------------- |
| Wards              | `towns.ts`, `*-town.ts`    | `town` shader; solid to walkers, decks are ground  |
| Building kit       | `engine/voxels/facade.ts`  | Also the street's; `farBuilding` is the coarse one |
| Ward parts         | `ward-kit.ts`              | Grid, row, deck, brackets, footbridge, crane       |
| Tendrils, country  | `spires.ts`                | Ways between wards; spires only round the city     |
| Section doors      | `portals.ts`               | 5; lit mouths; a click runs `cd`                   |
| Other machines     | `pods.ts`                  | 42; state from a storage buffer, never rebuilt     |
| Streets and pulses | `streets.ts`, `pulseCells` | One skin per busy street                           |
| Rock and shore     | `citadel.ts`               |                                                    |
| Outer wall         | `rampart.ts`               | Three tiers and bastions round the walked side     |
| Ceiling            | `cloudCells`               | Masses adrift, no cloud layer                      |

- **Ward palette:** warm white, steel, rust and brick (`chunks/palette.wgsl`); red only for fault
  and menace; amber (sodium) only for a slow machine. No blue, green or purple glow in a ward
  (`engine/shaders/palette.test.ts`). A zone is shown by the shape of its pods (`ZONE_MARK` in
  `pods.ts`: belts for a, b, c; ribs for the west), not by colour. Not yet in `look`/`ls`.
- **Three owners of colour** (owner, 2026-12-14): see [rendering](rendering.md#three-owners-of-colour).
- **Ground rising** also throws spray where it comes up (`SprayManager.splash`, a pool of 90 in our
  light; none under reduced motion) and tells `city.rose` (`riseEvents`, `RiseThrottle` in `terrain.ts`).
- Every ward's buildings are drawn however far: they are the skyline.
- **Tendrils are bodies, not lines:** `tendril()` takes a `TendrilDetail` (`engine/voxels/lattice.ts`):
  thick `root`, `sinew` strands round the root, underside `barbs`, `pits` (gaps in the skin, dark
  between the cells) and a `hook` tip. `spires.ts` sets three presets (`MAIN_`, `BRANCH_`,
  `WILD_DETAIL`); all stay high over the streets. All one kind, in the ward's red. As the hunt
  closes (`huntLevel` → `LatticeSkin.setMenace` in `metropolis.watch`) a band of light runs
  root to tip: light only, no cube moves.
- The outer wall is open at the harbour's end (the way in). Its gates are cut from the boat lanes
  and road decks, so a new lane or road opens its own; a test keeps ways and stands clear of it,
  but `nav` does not route round it. Move a ward and check `RAMPART.line` still holds it.
- `quiet` (the tutorial's beats): no tendrils or country; `app/world/hunt.ts` shows no eye, beam
  or drones. The sky follows `calm()`.
- A `District` may stage the city's build (`staging`) and set the fog (`air`): the train does.
- Life (`traffic.ts`, `searchlights.ts`): cars on the road decks; boats and shafts of light while
  calm only. Boat lanes stay clear of wards, the causeway and the town on the way in.
- The sea is the block ocean throughout (`ocean.ts`): blue and low while calm, with boats and
  `holograms.ts` over the wards; turned, the full swell.
- The tower's face is the Watcher's maw (`engine/voxels/maw.ts`, drawn in `monolith.fragment.wgsl`): its tiers step back behind it, and a test keeps its stone out of it.
- Bridgehead builds pylons round the bridge, never the bridge: that stays live, so a cut shows.

How a ward is made is in [voxel-wards](../plan/voxel-wards.md#spec).
Check captures at both sizes after moving a landmark, door or building.

## The journey (`hub/`)

```mermaid
flowchart LR
  c1["causeway<br/>mount"] --> c2["lift<br/>unit Requires"] --> c3["gateway<br/>ss, curl"] --> c4["ledger<br/>quorum 2 of 3"] --> c5["canal<br/>stuck consumer"] --> c6["yards<br/>replay"] --> c7["tower key<br/>chmod, ssh -i"]
```

- A puzzle (`kit/puzzle`) states what the world must look like, never the keys. The last step is
  the goal. `hint` climbs a ladder; `skip puzzle` and `ghost` pass.
- The puzzle's machine world (`world.ts`) is pure; it uses `/etc /mnt /dev /var`, never résumé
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

- `focus` walks to a file, `ping` lights it, `markers` are labels (`WorldLabels.svelte`);
  `Record.svelte` shows the file.
- Labels must stay clear of the crew channel, HUD and terminal.
