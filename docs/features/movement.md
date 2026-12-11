# First person and walking

[Documents](../README.md) · Design: [first person](../DESIGN.md#first-person-played-by-typing) ·
States: [machines/view.md](../machines/view.md), [avatar](../machines/city.md#avatar-walking-the-waypoint-mesh)

## Waypoints (`kit/waypoints/`)

```mermaid
flowchart LR
  table["Table: waypoints, ways"] -->|layout| mesh["Mesh: fewest hops"] --> traveller["Traveller<br/>at: along: halted:"] -->|onWaypoint| listeners["head, sound, journey"]
```

**To move where something stands or how it is reached, edit its table, nothing else.**

| Ground        | Table                                              |
| ------------- | -------------------------------------------------- |
| City          | `visit/city/realm/nav.ts`                          |
| Street, chase | `visit/street/stands.ts` (`chase.ts` holds points) |
| Causeway      | `visit/later/shore.ts`                             |
| Arcade        | `visit/arcade/room.ts`                             |

**Nothing in the way (owner, 2026-12-07).** Each ground has a sweep test that walks every hop
with a body (knees to just over the eyes) and finds nothing solid: `street/clearance.test.ts`,
`arcade/clearance.test.ts`, `later/clearance.test.ts`, and the city's own in `nav.test.ts`
(helper: `test/clearance.ts`).

- The street keeps its dressing (awnings, balconies, wires, tentacles, the city behind) out of
  the room round every way (`street/clearance.ts`, `inWay`, a `keepOut`). What stands on the
  ground (gates, counters, people, the quarter) is kept off the ways by where they run.
- The causeway's wreckage keeps out of its walk (`inShoreWay`).
- `Blocks.keepOut` is judged at the cube's snapped centre, where it is drawn.
- A step is no clip: a cube under the knees is walked over.

`Traveller`: `go`, `stop`, `place`, `rate` (hurry, reduced motion), `walked` (steps, bob).
`app/world/walker.ts` holds the opening's street, causeway and arcade travellers. The arcade's table
is carried into the street's building and joined at its door (`arcade-ground.ts`): in and out is on
foot.

## The head

- No body but your arms, and legs in a move ([wrist](wrist.md)); the chase ways' moves come from
  `visit/street/moves.ts`.
- **The eyes in a move** (`parkourAt`, pure): running, the next move's thing draws the eyes
  within `LOOK_AHEAD`; in it, they ride its own path over the feet's straight line (`liftIn`:
  a vault up early, a leap's arc, a drop that hangs then falls, a slide low) and look where it
  lands; landing, they dip and come up (`landingDip`). No step bob in a move.
- **Not floaty (owner, 2026-12-10: Mirror's Edge):** on a run the eyes lead along the way
  (`leadOf`, `LEAD` on: into a corner before it comes) and the head turns hard and settles fast
  (`RUNNING` gait, `stride`'s `settle`); walking turns at 3.5 rad/s; a face or glance comes round
  in ~0.25 s (`FACE_LAG`). On a run the head leans into a turn (`LEAN`, the camera's roll:
  `CameraController.setRoll`, `rolledUp`); never under reduced motion.
- Clearance lets a vault's straight line pass the thing it vaults, nothing else. One lens per screen shape (`LENS`), a fixed tip (`FRAMING`): opening the log
  moves nothing. Drag turns the head; typing or setting off faces it ahead.
- `engine/cameras/head.ts` (pure): turns first, never jumps. Places keep eyes at `EYE`, with short
  `step` words within `ROAM`.
- **Typing turns** to what the line is about (`kit/shell/facing.ts`, `Realm.regard`). In the
  chase, `cd <way>` turns to the way (`Story.facing` → `street:way:<word>` → `WAY_AIMS`).
- **Looking offers** the command of the nearest sight (`Realm.sights`, Tab takes it).
- **Actions gesture** (`engine/cameras/gesture.ts`). Which event shows which gesture is the table
  `app/world/cues.ts`: add a row to see another.
- Flights start from `CameraController.head()`, never the tipped pose.
- `app/world/Visor.svelte`: curved glass edge, a drifting scan line, chamfered brackets with
  rivets, side tick ladders, a hex cluster, compass, and the rail that ends in the status
  (`kit/watcher/Hud.svelte`: you as a hex cameo, flush at its top right). The lower frame rides
  the terminal's height (`--dock-height`, `Interactive.svelte`); aims stay in whole-view percents.
  Takes no clicks.
- The cursor carries two partial rings (`app/world/gauge.ts`, pure): your signal on its left
  (cyan, amber, red; `--` in ghost) and the time left of an open quick-time event or challenge
  on its right (`clockOf`). The terminal's own countdown and the challenge bar stay.
