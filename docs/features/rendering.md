# Rendering

[Documents](../README.md) · Design: [one living lattice](../DESIGN.md#one-living-lattice)

## Lifecycle (`app/host/`)

```mermaid
flowchart LR
  e["createEngine + scene"] --> en["onEnter: build ALL content"] --> reg["registerScene"] --> start["startEngine"] --> upd["onUpdate per frame"] --> d["dispose: stop, onExit, disposeScene, disposeEngine"]
```

Pipelines must exist at registration: build everything first, toggle afterwards.

## Babylon Lite, not core

`@babylonjs/lite`: WebGPU only, functional (factories, `addToScene`, `registerScene`,
`startEngine`). No `new Scene`, `MeshBuilder`, `Vector3`, `Effect.ShadersStore`. Matrices are
`Float32Array`s (translation in 12..14, `engine/math/math.ts`). Left-handed.

## Parts of `WorldHost` (`entry.ts`)

| Part                  | Job                               |
| --------------------- | --------------------------------- |
| `HeadLook`            | Turning to typed things, gestures |
| `CharacterController` | The opening's stance and walking  |
| `BuildIn`             | The arrival's build               |
| `Traveller`           | Jumps, wipe, wormhole, queue      |
| `Hunt`                | Eye, beam, drones                 |
| `Hud`                 | Labels, signs, visor              |

## Frame cost (`engine/perf/`)

**Ctrl+Alt+P** in the world (admin builds only) toggles a readout (`app/host/PerfOverlay.svelte`): fps, backing size,
draw calls, frame mean / p95 / worst, the GPU's frame and each frame-graph pass (Lite's
`timestamp-query` timers; they overlap, so passes do not sum to the frame), and the CPU by part
(`FramePerf.time` wraps each system of the frame's `SystemList`). Knobs switch a cost off to see it by difference:
`banks` (`Renderer.setBanks`) and `pixels` (`pixelCap`: one pixel to the page's).

- Off, nothing is measured and no timer is installed (`FramePerf` is a two-state machine).
- GPU timers arrive a frame or two late: for where time goes, not for gating a frame.
- Each system of the frame is timed under its name (`app/host/host.ts` `SYSTEMS`); a part of one system, wrap it in `perf.time('name', …)`. Add a knob with `perf.knob`.

## Realms and jumps

- One `Realm` per location (`engine/scene/realm.ts`), all at the origin; **only the active one is
  visible** (thin-instance count 0 hides). `applyTheme` mutates fog and clear colour in place.

```mermaid
flowchart LR
  lunge["lunge to from.exit"] --> wipe["voxel wipe (wipe.ts)"] --> swap["swap realm + theme"] --> burst["burst in from to.entry"] --> settle["to.rig(0)"]
```

- **Every warp is the voxel tunnel** (owner, 2026-12-08): between realms that can come undone, a
  warp gate (`TRIP`, ~4.2 s, `Realm.chaos`, `wormhole.ts`); the way in ends in the same tunnel.
  The 1.1 s wipe is left for less motion. Requests mid-jump queue (`transition.ts`).

## Blocks and the lattice (`engine/voxels/`)

- Places, safehouse and figures are blocks (`block.ts`); `latticed.ts` scales and turns them into
  cells. `PlaceSkin` is one mesh whose storage table holds heat and presence: no rebuilds.
- Layouts stay in their own units; only `PlaceRealm` scales.
- Everything looks alive: light swells through each structure (`swell-light`). **Cubes don't move
  one by one** (rejected by the owner). No voxel text.
- **What you stand on holds still** (owner, 2026-12-13): the town shader's sway fades in with
  height (`SWAY_FROM` 14 to `SWAY_FULL` 40, the wards' floor is 5.6), because a deck's cubes count as
  "all the way up" their own piles. Tentacles are exempt. Checked by differencing two captures.
- **The Watcher's skin** (owner, 2026-12-13; `chunks/watcher-skin.wgsl`):
  everything it grows or takes over (tentacles, sacs, lattice structures, the maw, the eye, the
  drones, the throat, the cinder holds) is mostly dark wet flesh with veins and ribbing, with
  patches of char whose embers wake in the thin places. A swell runs through it with ripples
  riding on it, as the sea's do, and a faint electric thread crackles on the crests. It is never
  bright (`DIM`). No thin outlines, no steel, no warm light. Warm white is kept for contrast: a
  leader's crown (dim), a slot being moved, the teeth's bone (dull pinkish-grey in red gum, never yellow; 24, 18 and 14 teeth to a ring, `MAW`). Our own ways stay warm white.
- **A bay is held by a cindering wall** (owner, 2026-12-13; `embedBays` in `ward-kit.ts`, called by
  `hangBays`): the wall itself burns away round the bay, charred through, with a crust, broken
  slabs, cracks, a scar to the bay, bared rebar and cinders at the foot. Material `Cinder` (id 21:
  every id over 50 is the maw's). **Nothing in it moves** (no tentacles, no sway); the shader
  washes heat out from the bay over ember-lit char, orange-red, never black and red. The West
  Region has none.

## Three owners of colour

Owner, 2026-12-14: what we make, what the world is and what the Watcher grows are consistent but
different (`chunks/palette.wgsl`; `engine/shaders/palette.test.ts` keeps them apart).

| Owner   | Colour                                | Constants                                      | Used for                                                                                        |
| ------- | ------------------------------------- | ---------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Ours    | The one clean warm white, brightest   | `OUR_LIGHT` (= `OURS` in TS)                   | Our ground, ways, paths, portal, rise spray                                                     |
| World   | Steel, rust, brick, dim orange lamps  | `STEEL` `RUST` `BRICK` `LAMP` `SODIUM`         | Streets, windows, signs, ward decks                                                             |
| Watcher | Crimson, blood, ember; bone for teeth | `CRIMSON` `BLOOD` `EMBER` `BONE`               | Tendrils, skin, veins, the sea's red spume                                                      |
| Arcade  | Cyan, magenta, amber, violet on dark  | `ARC_CYAN` `ARC_PINK` `ARC_AMBER` `ARC_VIOLET` | Indoors only (`clear` > 0.5), the arcade's neon and glass (`visit/arcade/look/arcade-theme.ts`) |

The world is never brighter than ours and never red; ours is never red.

- **The ground we walk on is the old ground's look** (owner, 2026-12-13; "the ground we walk on" in
  `town.fragment.wgsl`): dark tiles lit along their edges with a light carried across, on a ward's
  deck. The old rising way tiles are taken out wherever a deck is (`onDeck` in `towns.ts`, used by
  `wayTiles`), so they no longer show through. The ocean is left alone (owner: best look).
- **Our structures ripple now and then** (`chunks/ripple.wgsl`, in `lattice-vertex`): ours only
  (calm and angry light the same). Every 7 to 12 s a smooth ring runs out from a source of its own
  per 120-unit block, swelling the cubes it passes in size and washing them in colour (warm white,
  amber, rose; `vGlitch` carries it to the fragment). Never a flash, a blink or a jump.
- **Except when overrun** (owner, 2026-12-08): the street collapses without anything passing
  through anything (`alive` chunk, `alive.ts`):
    - Judge a cube from where it **rests** (`m[3].xyz`), never where it has swayed to, or its
      numbers change every frame.
    - What falls goes **straight down**, a `FALL.slab` square at a time, flickering first; in a
      column a lower cube never lets go after a higher one. Keep cubes on the 0.75, 1.5 or 3 grid.
    - Only the buildings no way runs through or behind come down (`collapses`). What stays only
      dissolves where it stands. The chasm's buildings sink whole.
    - The shutter alone leaves the vertical: its strips tip back and are drawn down into the great mouth.
- The picture tears in bursts (`TEAR`, whole screen bands, at most 2 a second); off under reduced
  motion (`setTear`).
- People: `person.ts`, all on joints (`jointed-figures.ts`); the street's crowd walks them, those who stay put
  (street, train, FOUR NINES) are held in a pose, still when less motion is asked.
- Movers (`movers.ts`): cars, boats and small life are boxes placed by the page each frame; a
  part may `swing` (tails, wings) at its mover's `gait`, and a mover may be hidden.
- Figures (`jointed-figures.ts`): people and dogs are cubes on joints (`pitch` or `yaw`, a knee hung from
  a hip). Never animate a limb by sliding its cubes: it shears (rejected by the owner).
- A district may light its own `town` skins: `setLamps` (up to `LAMP_COUNT`, `effects/light/lamps.ts`)
  and `dim`, how much of the moon and sky it gives up for them. Without `dim`, no lamp is read.
- `engine/effects/light/beam.ts` and `spotlights.ts`: voxels are for the world, not for light.
- The arcade lights itself (`lampPool`/`lampsAt` in `lights.ts`, kart headlamps; `visit/arcade/look/arcade-set.ts`); `PaneGlass.setCalm` turns the pane's rain off indoors.
- **Glass is not cubes** (owner, 2026-12-07): see-through windows are `effects/particles/glass.ts` panes;
  `Material.Glass` is shaded as one reflective sheet in the `town` shader.
- A material over 64 (`ABOARD`) is carried with the train.
- Signs are `effects/light/neon.ts`: words drawn once into a mipmapped atlas, lit by the `neon` shader.
  Its matrices carry data in their spare row: never `m * position`.
- The `town` shader lays a drifting mist low down.
- **No rain inside** (owner, 2026-12-08): not in a warp's tunnel (`Realm.dry`), the arcade, the
  train, the row's buildings or the shotengai. One roof at a time (`District.roof`), judged by a
  drop's middle: give it a margin.
- Banks of fog roll through a realm whose theme has `banks` (the city): `applyBanks`
  (`chunks/fog.wgsl`) marches from the eyes to each surface. Their clock and thickness ride in
  the scene fog's `start` and `end`; they hold still under reduced motion. A new city surface
  shader calls it.
- **One and its batch** (owner, 2026-12-29): a thing drawn many at a time is a real class (`Hologram`: a
  `Transform`, a colour, how far it has come on) that implements `Instanced` (`instancing/batch.ts`: `changed`,
  `writeMatrix`, `settle`), and an `XBatch` extends the abstract `Batch<T>`, which owns the one mesh and the
  thin-instance buffer, lays it again only when a member changed, and does `add`, `remove`, `setActive`. A
  batch holds no per-item maths. Holograms are the first; screens, panes and the rest are not moved yet.
- Steam (`effects/particles/steam.ts`) is alpha-blended wisps: the stall's pot, the espresso machine, the
  cups on its tables, the alleys' vents.
- The sea is cubes (`city/metropolis/weather/ocean.ts`), blue and gently swelling while calm (`CALM_SWELL`).
  Light is smooth, not cubes: `effects/surface/hologram.ts` (one) and `hologram-batch.ts` (the series).
- The calm sky is voxel clouds (owner, 2026-12-08), cubes marched in the `sky` shader, fogged
  only low down so thick air keeps them. Lightning is smooth, not voxels: `effects/light/lightning.ts`
  says when (none under reduced motion), the shader draws the fork. No thunder.
- Past the sea's apron a skirt of wide cubes (`SKIRT`) runs far beyond where the train starts,
  so its edge is never seen.
- The `town` shader's colour: six building paints, blue/rose/teal light by face (off once turned),
  `Ground`, `Leaf` and `Billboard` materials.

## Doorways (`engine/scene/portal.ts`)

A `Portal` sheet drawn by the `doorway` shader: a passage with true depth, round or square.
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
- Tests mock Lite: `vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'))`. Arrow-field
  classes need explicit factories.
- Generators take an injectable `random` (`seededRandom`).
- Captures: use `chrome-headless-shell`
  (`~/.cache/ms-playwright/chromium_headless_shell-*`), with `--mute-audio`; full headless
  Chromium shows WebGPU blank.

To see one realm or model alone, without the director: the `Stage` in `_storybook/stage/` ([storybook](storybook.md)).
