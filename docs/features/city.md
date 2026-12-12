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
  it, far gate names larger (`labelScale`).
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

- Every ward's buildings are drawn however far: they are the skyline.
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
- The tower's tiers step back behind the Watcher's eye; a test keeps its stone out of it.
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

- Eye on causeway (far half), lift, ledger, yards; drones on gateway, canal, keyway. First of each
  hunter always, then `CHANCE` 0.7 (never twice running, one sure in `SURE_EVERY` 3). The
  causeway's is `later`: watched only once some hunter has been met, so the first crossing is clear.
  Only walking is interrupted.
- Eye: **moving** while it looks is challenged; standing still never is. It looks away for
  `CLEAR` 3 s (a walk across a stretch takes about 2.6 s). Drone: dives at once; `hide` works
  under cover.
- Answers get `HURRY` (two thirds) of the usual time, for both. These are the walk's own; `cd`
  trips keep the Watcher's `RULES`, and the opening and districts keep `SWEEP`.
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
