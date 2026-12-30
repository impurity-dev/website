# Instancing: one class per thing, a batch to draw them

[Documents](../README.md) · [Rendering](rendering.md) · Plan history: the owner's ask of 2026-12-29

```mermaid
flowchart TB
  Instanced["Instanced (contract)<br/>changed, writeMatrix, settle, writeColour?"] --> Batch["Batch&lt;T&gt;<br/>a series of real objects"]
  Instanced --> Pool["Pool&lt;T&gt;<br/>fixed capacity, reused every frame"]
  Batch --> Mesh["InstancedMesh<br/>mesh, scene, teardown, setActive, count"]
  Pool --> Mesh
  Cloud["Cloud<br/>baked matrices, a material and its clock, update"] --> Mesh
  Batch --> Apparition["Apparition&lt;T&gt;<br/>one thing, there only while it burns"]
```

Owner, 2026-12-29: a thin-instance system "doesn't represent 1 hologram anywhere, it's the whole system"; "a batch is a series of the smaller objects", applied throughout, one naming schema.

## The rules

- The thing is `X` (its own class and file, implements `Instanced`, knows no GPU); the series is `XBatch`; a fixed-capacity pool of
  transient things is `XPool`; a baked field of cubes is a `Cloud` (`extends Cloud`). A batch holds no per-item maths.
- **A batch and a cloud each have an `update(dt, ...)`**, abstract: the frame step (a batch lays what changed and tells its shader; a cloud's
  begins with `tick(dt)`, which moves its clock on and writes `time`). A cloud owns its `material`, so no subclass keeps one of its own.
- Only `engine/instancing/` calls `setThinInstances`, `setThinInstanceCount` or `setThinInstanceColors`; `src/lib/instancing.test.ts`
  holds that, the names, and that what a batch draws implements `Instanced`.
- A batch lays only when a member `changed`; a pool owns one buffer made once and allocates nothing per frame.
- `writeSheet` (`instancing/sheet.ts`) is the "out, up, across, middle" matrix a flat sheet writes.

## What is what

| Kind             | Items and drawers                                                                                                                                                                                          |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Batch (things)   | `Hologram`/`HologramBatch`, `Screen`/`ScreenBatch`, `Pane`/`PaneBatch`, `NeonSign`/`NeonBatch` (atlas, storage buffer), `KartPart`/`KartBatch`, `CabinetScreen`/`CabinetScreenBatch`, `Board`/`Scoreboard` |
| Apparition (one) | `Doorway`/`Portal`, `Disc`/`Throat`, `Disc`/`RiftDisc`                                                                                                                                                     |
| Pool (per frame) | `Chunk`/`ChunkPool` (`DebrisEmitter`, `Dissolve`), `Piece`/`PiecePool` (confetti), `Mark`/`MarkPool` (the target field)                                                                                    |
| Cloud (baked)    | `Ocean`, `Citadel`, `RainEmitter`, `SteamEmitter`, `SprayCloud` (spray and its ground splash), `LatticeSkin`, `WatcherEye`, `DroneFace`, `Wormhole`                                                        |

## Gotchas

- **What reading the code found:** `LatticeSkin` cells, `WatcherEye`, each drone's face and the spray are baked cubes moved by
  the shader, so they are clouds, not item objects. A drone is a record with its own face mesh (its uniforms are its own) and a beam; a kart is
  one mesh of `KartPart`s per kart (its role and tint are its own). Spray is a cloud, not a pool of drops: the GPU throws it.
- A `Pane` is placed by a `Transform` (position, rotation, scale `[wide, high, thick]`); the pinball glass leans (pitch), the train's turns (yaw).
- Fields moved by a pose, not a clock (the arm `Part`s, the target `ShellCloud`), extend `InstancedMesh` directly: they are baked cubes but have no `update`.
- `Apparition.setActive(true)` does nothing: only the thing's own power shows it.
- Exhibits (`_stories`): the controls are the item's own props; regenerate with `WRITE_STORIES=1 pnpm vitest --run src/lib/exhibits.test.ts`, then `pnpm format`.
- Not built: GPU-side simulation, a scene graph, a batch for non-box meshes (the batch takes the mesh it is given).
