# Environment: reusable objects for what a place is made of

[Documents](../README.md) · Layout: [layout.md](layout.md) · Held by `src/lib/layout.test.ts` and `scripts/dependency-cruiser.mjs`.

```mermaid
flowchart TB
  chapter["chapter / kit unit<br/>decides where, and drives"] -->|"place, set, tint, tune"| complex
  subgraph environment
    complex["complex: Frontage, Surroundings"] --> compound["compound: Stall, VendingMachine, LanternString"]
    compound --> base["base: NeonPanel, HologramSheet, Lamp, Wire, PaperLantern, Bracket, Road, Pavement"]
    control["control: contracts, Dial, Transform"]
  end
  base --> engine
  environment -. "knows no chapter, content, kit or bus" .- chapter
```

An object is one class in one file (parameters, seeded build, its own behaviour, its test beside it). It holds a
raw `Transform` and is influenced only through the generic contracts in `control/`; the outside adapts to it.

| Contract (`control/contracts.ts`) | Shape                           | Implemented by                       |
| --------------------------------- | ------------------------------- | ------------------------------------ |
| `Placeable`                       | `transform`, `place(transform)` | every object                         |
| `Switchable`                      | `on`, `set(on)`                 | `Lamp`                               |
| `Tintable`                        | `tint(colour)`                  | `NeonPanel`, `HologramSheet`, `Lamp` |
| `Tunable` + `Channel`             | `channels: Map<name, Channel>`  | `NeonPanel`, `Lamp`                  |
| `Anchored`                        | `anchor(name): Transform`       | `Stall` (`counter`, `awning`)        |

Channels (a number between `min` and `max`, written with `tune(target, name, value)`):

| Object      | Channel     | Effect               |
| ----------- | ----------- | -------------------- |
| `NeonPanel` | `lit`       | 0 dark to 1 lit      |
| `NeonPanel` | `anger`     | the tube goes to red |
| `NeonPanel` | `wrong`     | lit a little sick    |
| `Lamp`      | `intensity` | its reach, 0 to 1    |

## Rules

- **Down only.** `base` imports nothing of `compound` or `complex`; `compound` only `base`; `control` no level; no import between sibling kind folders; `environment` imports only `core` and `engine`.
- **Knows nothing of the outside.** No chapter, `content/` text, bus message, machine state or `Settings`: text, palette and look are parameters. Controllers live in a chapter or `kit` unit and write channels from bus events.
- **A new interface** needs two unrelated objects that use it; until then it stays in its object's file.
- Unknown channel: `tune` throws under test and logs in the game.
- Outside code imports `#lib/environment` (the door), never a file inside.

## Used by

- `NeonPanel`: the street's signs and the arcade's. `HologramSheet`: the town's holograms and the city's. `Lamp`: the arcade's breathing fixtures.
- `Stall`, `VendingMachine`, `Road`, `Pavement`, `Wire`, `LanternString` (with `PaperLantern`), `Bracket`: the street's furniture (`visit/street/buildings/furniture.ts`).
- `Frontage`: the street's two rows and every ward of the city (`Frontage.of(spec, ground).emit(blocks)`, `.far(blocks)`).
- `Surroundings`: the country round a city place.
- Every object has a story in `_stories/` (Storybook: structures/Environment and exhibits/Environment). Its controls are its own props (rebuild it) and channels (`live`, through `tune`), and nothing else: no showcase knob, no camera or time control. Voxel objects are drawn by `objectExhibit`/`objectCellsExhibit` (`_storybook/stage/structures.ts`); the lamp's story is lit in the calm world, as the town's lamps give no light in the angry one.

## Not built

Objects with one user so far stay in their chapter (the promotion rule): rooftops, alleys, a lamp post, a plaza, a block, a storefront, `base/structure` walls and windows, `base/props` vents and antennas. They move in when a second chapter needs them.
