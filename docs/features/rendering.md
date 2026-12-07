# Rendering

[Documents](../README.md) · Design: [one living lattice](../DESIGN.md#one-living-lattice)

## Lifecycle (`app/world/`)

```mermaid
flowchart LR
  e["createEngine + scene"] --> en["onEnter: build ALL content"] --> reg["registerScene"] --> start["startEngine"] --> upd["onUpdate per frame"] --> d["dispose: stop, onExit, disposeScene, disposeEngine"]
```

Pipelines must exist at registration: build everything first, toggle afterwards.

## Babylon Lite, not core

`@babylonjs/lite`: WebGPU only, functional (factories, `addToScene`, `registerScene`,
`startEngine`). No `new Scene`, `MeshBuilder`, `Vector3`, `Effect.ShadersStore`. Matrices are
`Float32Array`s (translation in 12..14, `engine/shared/math.ts`). Left-handed.

## Parts of `EntryController` (`entry.ts`)

| Part        | Job                               |
| ----------- | --------------------------------- |
| `Head`      | Turning to typed things, gestures |
| `Walker`    | The opening's stance and walking  |
| `Builder`   | The arrival's build               |
| `Traveller` | Jumps, wipe, wormhole, queue      |
| `Hunt`      | Eye, beam, drones                 |
| `Overlays`  | Labels, signs, visor              |

## Realms and jumps

- One `Realm` per location (`engine/scene/realm.ts`), all at the origin; **only the active one is
  visible** (thin-instance count 0 hides). `applyTheme` mutates fog and clear colour in place.

```mermaid
flowchart LR
  lunge["lunge to from.exit"] --> wipe["voxel wipe (wipe.ts)"] --> swap["swap realm + theme"] --> burst["burst in from to.entry"] --> settle["to.rig(0)"]
```

- About 1.1 s (`transition.ts`). City ↔ place goes through a warp gate (`TRIP`, ~4.2 s,
  `Realm.chaos`, `wormhole.ts`). Requests mid-jump queue.

## Blocks and the lattice (`engine/voxels/`)

- Places, safehouse and figures are blocks (`block.ts`); `latticed.ts` scales and turns them into
  cells. `PlaceSkin` is one mesh whose storage table holds heat and presence: no rebuilds.
- Layouts stay in their own units; only `PlaceRealm` scales.
- Everything looks alive: light swells through each structure (`swell-light`). **Cubes don't move
  one by one** (rejected by the owner). No voxel text.
- People: `person.ts`, idling as whole figures.
- `engine/effects/beam.ts` and `spotlights.ts`: voxels are for the world, not for light.

## Doorways (`engine/scene/doorway.ts`)

A `Doorway` sheet drawn by the `doorway` shader: a passage with true depth, round or square.
**Only for ways into another world** (the five section doors, `MOUTHS` in `portals.ts`). Other
doors are voxels. It is not a lattice skin, so the city sets its power for the build and trips
(`solid` in `metropolis.ts`).

## Shaders (`engine/shaders/`)

- WGSL only: `wgsl/<name>.{vertex,fragment}.wgsl`, listed in `SHADERS` (`manager.ts`). Shared code
  in `wgsl/chunks/` via `#include<chunk>` (include once).
- Lite prepends `scene`, `shaderSystem`, `shaderUniforms`, `VertexInput`: don't redeclare.
- Entry points `mainVertex(input: VertexInput)`, `mainFragment(input: VertexOutput)`; share
  `VertexOutput` by a `*-varyings` chunk.
- Every uniform read must be declared on the material (tested). `storm` needs `STORM_UNIFORMS`;
  `monolith`/`ocean-wave` need `footprintUniforms()`.
- No overloading: unique function names. Avoid `a` and type names like `array` as identifiers.

## Quirks and testing

- A thin-instanced mesh first synced at count 0 marks its colours uploaded with no data: send
  colours again on show.
- Tests mock Lite: `vi.mock('@babylonjs/lite', () => import('$lib/test/lite-mock'))`. Arrow-field
  classes need explicit factories.
- Generators take an injectable `random` (`seededRandom`).
- Captures: use `chrome-headless-shell`
  (`~/.cache/ms-playwright/chromium_headless_shell-*`), with `--mute-audio`; full headless
  Chromium shows WebGPU blank.
