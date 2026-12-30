---
status: todo
priority: 12
summary: Every thin-instance system becomes a real class per thing, drawn by a Batch (or Pool, or Cloud); one naming schema.
feature: features/rendering.md
---

# Instancing: one class per thing, a batch to draw them

## Goal

Owner, 2026-12-29: holograms "shouldn't have a height, [they] should instead have a transform we place at the exact location", and a thin-instance system "doesn't represent 1 hologram anywhere, it's the whole system": "I would expect this pattern to be applied throughout the code using the same naming schema. A batch is a series of the smaller objects."

Holograms are done: `Hologram` (`engine/effects/surface/hologram.ts`) implements `Instanced`, `HologramBatch` extends `Batch<T>` (`engine/instancing/batch.ts`). This plan moves every other thin-instance user onto the same pattern. Found by reading all 24 non-test callers of `setThinInstances` (2026-12-29).

## Spec

```mermaid
flowchart TB
  Instanced["Instanced (contract)<br/>changed, writeMatrix, settle"] --> Batch["Batch&lt;T&gt;<br/>series of real objects"]
  Instanced --> Pool["Pool&lt;T&gt;<br/>fixed capacity, rewritten from plain data each frame"]
  Batch --> base["InstancedMesh (shared plumbing)<br/>mesh, addToScene, teardown, setActive, count"]
  Pool --> base
  Cloud["Cloud<br/>baked matrices, no per-item objects"] --> base
```

**Naming** (one schema, a guard test holds it): the thing is `X` (a class with its own state, in its own file); the series is `XBatch`; a fixed-capacity pool of transient things is `XPool`; a baked field of cubes is a `Cloud` subclass (`OceanCloud`...). Item class and batch sit side by side. A batch holds no per-item maths; the item writes its own matrix.

**Shared (`engine/instancing/`)**

- `InstancedMesh`: the plumbing every one repeats now: `addToScene`, `ownSubscriber(removeFromScene)`, `setActive` (`count` or 0), `pickable = false`. `Batch`, `Pool` and `Cloud` extend it.
- `Pool<T extends Instanced>`: `capacity`, `place(items)` lays the first `capacity` and shows that many; none: nothing drawn.
- `Cloud`: takes packed `matrices` and a `count` once; `setActive` only.
- `sheet.ts`: `writeSheet(out, offset, transform, [wide, high], spare)`: the "out, up, across, position" matrix `Hologram`, `Screen` and `NeonSign` each write now; the three spare-row values are the caller's.
- `Batch` gains `protected onLaid()`, called after a lay (neon uses it to upload its storage buffer).

**Group 1: things (class + `XBatch`)**

| Today                                                                         | Becomes                                                                                                                                                                                                                                        |
| ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `effects/surface/screens.ts`: `Screen` data and a parallel `ScreenState[]`    | `Screen` class (transform, `shows`, `seed`, its own `on`, `look`, `anger`) and `ScreenBatch`. `ads.ts` `streetScreens()` builds `Screen`s; `screenState` sets them.                                                                            |
| `effects/light/neon.ts`: `NeonSign` and `NeonState` by id                     | `NeonSign` class (cell, transform via `Placeable`-style `place`, colour, `lit`, `flicker`) and `NeonBatch`: it keeps the atlas, texture, storage buffer and `Registry` of ids. `environment` `NeonPanel` adapts to it as `HologramSheet` does. |
| `effects/particles/glass.ts`: callers pass matrices to `place(matrices, lit)` | `Pane` class (transform) and `PaneBatch`, moved to `effects/surface/` (a pane is not a particle). `street-glass.ts` holds `Pane`s and places them.                                                                                             |

**Group 2: pools (`XPool`)**: items are plain data rewritten every frame, so a class per piece must not allocate per frame: each pool keeps `capacity` reusable item objects and `place(data)` fills them.

| Today                                          | Becomes                                                                                                                                  |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `particles/debris.ts` `DebrisEmitter`, `Chunk` | `Chunk` item, `ChunkPool`                                                                                                                |
| `particles/shot-dissolve.ts` (chunks)          | uses `ChunkPool`; its cubes stay data                                                                                                    |
| `visit/arcade/look/confetti.ts` `Piece`        | `Piece` item, `PiecePool`                                                                                                                |
| `surface/target-field.ts` `Mark`, shell        | `Mark` item, `MarkPool`; the body shell is a `Cloud`                                                                                     |
| `visit/city/metropolis/weather/spray.ts`       | `Drop` item, `DropPool` (it also sets per-instance colours: `Instanced` gains optional `writeColour`, laid with `setThinInstanceColors`) |

**Group 3: clouds (`Cloud`)**: packed once, animated in the shader; a cube is not a thing, so no item objects. They only drop the repeated plumbing:
`ocean.ts`, `citadel.ts`, `rain.ts`, `steam.ts` (seeds), `lattice-skin.ts`, `eye.ts`, `flock.ts`, `wormhole.ts`, `sdf.ts`, `body.ts` (arms: per-frame matrices and colours, so it extends `InstancedMesh` and keeps its own lay). **First task reads `lattice-skin`, `flock`, `body`, `wormhole` closely** (only skimmed): if a limb or a drone is a real object, it becomes an item and its group a `Batch`; say so in the doc, never drop it silently.

**Group 4: one instance (count 1)**: `portal.ts`, `throat.ts`, `rift.ts`, `scoreboard.ts`, `arcade-screens.ts`, and the kart parts in `karts.ts` (one mesh per kart: the kart is its own mesh, its parts the instances; per-kart uniforms keep a mesh each). Each is a one-member `Batch` of an item (`Doorway`, `Throat`, `Rift`, `Board`, `CabinetScreen`) placed by a `Transform`: the `...Matrix()` helpers go, the transform is the placement. `karts.ts` becomes `Kart` (its own `Instanced` parts) and `KartBatch` of its parts.

**Rules**

- Items know no GPU; batches know no per-item maths; `engine` imports no `environment`; chapters build items, never matrices.
- A batch lays only when a member has `changed`; nothing allocates per frame in the pools (the tests count `new Float32Array` calls through the mock).
- Exhibits (`_stories`): the controls are the item's own props and transform, no `height` knobs; `WRITE_STORIES=1 pnpm vitest --run src/lib/exhibits.test.ts` then `pnpm format`.
- Every moved file keeps its test, rewritten for the item and the batch.

**Not built**: GPU-side simulation, a generic scene graph, a `Batch` for non-box meshes (the batch takes the mesh it is given).

## Tasks

- [ ] Read `lattice-skin.ts`, `flock.ts`, `body.ts`, `wormhole.ts`; write what each is (item or cloud) at the top of `docs/features/rendering.md`'s instancing bullet.
- [ ] `engine/instancing/`: `InstancedMesh`, move `Batch` onto it, `Pool`, `Cloud`, `sheet.ts` (+ `writeColour`, `onLaid`); one test each; `Hologram` writes through `writeSheet`.
- [ ] `Screen` + `ScreenBatch` (`screens.ts` → `screen.ts`, `screen-batch.ts`), callers `ads.ts`, `street-parts.ts`, `street-set.ts`; tests; the Effects exhibit.
- [ ] `Pane` + `PaneBatch` in `effects/surface/`; `street-glass.ts` and its test; the exhibit.
- [ ] `NeonSign` + `NeonBatch` (`neon.ts`), `NeonPanel` adapting to it; callers in the street and the arcade; tests.
- [ ] Pools: `ChunkPool` (debris, shot-dissolve), `PiecePool` (confetti), `MarkPool` (+ shell cloud), `DropPool` (spray); a test that a frame allocates nothing.
- [ ] Clouds: `ocean`, `citadel`, `rain`, `steam`, `lattice-skin`, `eye`, `flock`, `wormhole`, `sdf`, `body` onto `InstancedMesh`/`Cloud` (items where the first task found them).
- [ ] One-instance users: `portal`, `throat`, `rift`, `scoreboard`, `arcade-screens`, `karts` as items in a `Batch`; remove the `...Matrix()` helpers.
- [ ] A guard test (beside `game-naming` in `architecture.test`): no file outside `engine/instancing/` calls `setThinInstances` or `setThinInstanceCount`; every `*Batch`/`*Pool` extends one of the bases; every item implements `Instanced`.
- [ ] Docs: `docs/features/rendering.md` (the bullet becomes a short section: diagram, the three bases, the naming table), `environment.md` for `NeonPanel`; delete this plan's file when done and keep what outlives it there.

## Verify

- `pnpm vitest --run src/lib/engine src/lib/environment src/lib/visit src/lib/kit src/lib/player`, `pnpm check`, `pnpm lint`, `pnpm depcruise`, `pnpm dup`, then `pnpm verify`.
- `grep -rn "setThinInstances\|setThinInstanceCount" src --include=*.ts` outside `engine/instancing/` and tests: none.
- By eye (owner, captures are black here): the street's holograms, screens, neon and glass look as before, the arcade's karts and confetti, the city's ocean and rain.

## Review
