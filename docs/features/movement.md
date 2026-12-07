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

`Traveller`: `go`, `stop`, `place`, `rate` (hurry, reduced motion), `walked` (steps, bob).
`app/world/walker.ts` holds the opening's street, causeway and arcade travellers. The arcade's table
is carried into the street's building and joined at its door (`arcade-ground.ts`): in and out is on
foot.

## The head

- No hands or body. One lens per screen shape (`LENS`), a fixed tip (`FRAMING`): opening the log
  moves nothing. Drag turns the head; typing or setting off faces it ahead.
- `engine/cameras/head.ts` (pure): turns first, never jumps. Places keep eyes at `EYE`, with short
  `step` words within `ROAM`.
- **Typing turns** to what the line is about (`kit/shell/facing.ts`, `Realm.regard`).
- **Looking offers** the command of the nearest sight (`Realm.sights`, Tab takes it).
- **Actions gesture** (`engine/cameras/gesture.ts`). Which event shows which gesture is the table
  `app/world/cues.ts`: add a row to see another.
- Flights start from `CameraController.head()`, never the tipped pose.
- `app/world/Visor.svelte`: brackets, compass, reticle; takes no clicks.
