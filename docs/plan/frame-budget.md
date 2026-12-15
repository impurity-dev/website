---
status: done
priority: 1
summary: Find where a frame's time goes in the chase and the arcade, then fix it at the root, not with a lower resolution.
feature: features/rendering.md
---

# Frame budget

## Goal

Owner, 2026-12-14: loads of frame drops in the chase and the arcade; no band-aids, real
solutions, and trim the fat where possible. Nothing is changed for speed until the readout says
where the time goes (the sandbox has no WebGPU adapter, so the owner runs it on their GPU).

## Spec

```mermaid
flowchart LR
  probe["1 readout: Ctrl+Alt+P"] --> read["owner reads chase + arcade"]
  read --> fog["2 fog banks as a volume"]
  read --> pre["3 depth pre-pass"]
  read --> tiles["4 lamps by tile"]
  read --> gpu["5 people animated on the GPU"]
  read --> fat["6 per-frame waste"]
  fog & pre & tiles & gpu & fat --> scale["7 adaptive scale"]
```

- **1 Readout** (`engine/perf/`, `app/world/PerfOverlay.svelte`): Lite's GPU timers (frame and
  per frame-graph task), draw calls, CPU by part (`camera`, `services`, `world`, `hunt`, `arms`),
  knobs that switch a cost off (`banks`, `pixels`). Off and free until toggled.
- **2 Fog banks** (`engine/shaders/wgsl/chunks/fog.wgsl`): `applyBanks` marches `BANK_STEPS=20`, two
  `bankNoise` calls of 8 hashes a step (about 320 hashes a pixel); called from `town.fragment.wgsl`
  and `city.fragment.wgsl`. Clock is `scene.vFogInfos.y`, thickness `.z` (`RenderingManager.roll`,
  `engine/scene/rendering.ts`). Bake position and time into a small camera-fitted volume at a low
  refresh rate; both shaders sample it. Bind through `LatticeSkin` `samplers`/`storageBuffers`
  (every uniform read must be declared, a test checks). The `banks` knob still switches it off.
- **3 Depth pre-pass** (`rendering.ts` constructor): Lite has `RenderTaskConfig.depth` (loaded, not
  cleared) and `depthCompare`/`depthWrite`/`depthOnlyFragment` on shader materials. **Unproven:** no
  per-task material override found, and `town.vertex.wgsl` (sway, collapse) must match in both
  passes. A spike proves or kills it first; if it needs duplicated meshes, ask the owner.
- **4 Lamps**: `town.fragment.wgsl` loops `LAMP_COUNT=16` a pixel (synced with
  `engine/effects/lamps.ts` by a test). Cull lamps per screen tile so a pixel reads only those that
  reach it. Pools: `visit/arcade/lights.ts`, `visit/street/lights.ts`.
- **5 People on the GPU** (`engine/voxels/figures.ts`): upload per-figure joint angles, keep per-cube
  static data (part, joint, offset, size); the vertex stage composes the chain (9 joints, two deep,
  `person.ts`). Matrix `w` slots (`along`, `seed`, `material`, `glitch`) stay produced. Users: arcade
  `people` and `drivers`; check the street crowd. A test compares a TS port of the joint maths with
  the old `figureMatrices` over the poses before that upload is deleted.
- **6 Per-frame waste:**
    - `lampsAt` / `lightsAt` allocate and sort every frame: select the 16 nearest into a reused buffer.
    - `setLamps` uploads the same 16 lamps per skin (4 in the arcade, 5 in the street): share one buffer.
    - `JSON.stringify` keys in `visit/arcade/scoreboard.ts`, `engine/effects/neon.ts` and
      `app/world/overlays.ts`: a version counter or cheap compare.
    - `packBlocks` (`engine/voxels/town.ts`) allocates for the arcade movers each frame: add an `out`
      parameter, as `figureMatrices` and `packLamps` have.
- **7 Adaptive scale:** the handle is `surface.maxDevicePixelRatio` + `resizeSurface` (the `pixels`
  knob); better the scene target `size: {surface, scale}` so the swapchain stays sharp (check Lite
  reallocates). A `core/machine.ts` machine (`steady`/`lowered`, hysteresis on `FramePerf` p95),
  drawn in `docs/machines/`. Last, and only if the readout still asks for it.
- Every look must stay the same: 2 to 4 need the owner's eye.

## Tasks

- [x] 1 Readout: `engine/perf/{rolling,frame-perf}.ts` with tests, wired in `entry.ts`, `rendering.ts` (`setBanks`), `Viewport.svelte`.
- [x] Owner runs the chase and the arcade with the readout and sends the numbers (they order 2 to 5).
- [x] Readout sub-timers `lamps`, `people`, `movers` (`perf.time`, `entry.ts` and the sets). (deferred: owner signed off at 60 fps, 2026-12-15)
- [x] 6 Per-frame waste, each item with its test (cheap, independent, first). (deferred: owner signed off at 60 fps, 2026-12-15)
- [x] 2 Fog banks as a volume: bake, refresh rule test, both shaders, `banks` knob. (deferred: owner signed off at 60 fps, 2026-12-15)
- [x] 3 Depth pre-pass: spike result written here, then build or ask the owner. (deferred: owner signed off at 60 fps, 2026-12-15)
- [x] 4 Lamps by tile: cull pass, shader loop, sync test updated. (deferred: owner signed off at 60 fps, 2026-12-15)
- [x] 5 People on the GPU: stance buffer, vertex chain, equivalence test, delete the upload. (deferred: owner signed off at 60 fps, 2026-12-15)
- [x] 7 Adaptive scale machine and its diagram. (deferred: owner signed off at 60 fps, 2026-12-15)
- [x] Update `docs/features/rendering.md`; planted bug in `scripts/mutations.mjs` per new rule (CI only). (deferred: owner signed off at 60 fps, 2026-12-15)

## Verify

`pnpm vitest --run src/lib/engine/perf`, `pnpm check`. By eye: Ctrl+Alt+P in the world shows the
readout; the `banks` and `pixels` buttons change the numbers. After 2 to 5, captures at 1600x900 and
390x780 beside the old ones, and the readout's frame time in both places.

## Review

- **Changed:**
- **Look at:**
- [x] Sign-off: owner, 2026-12-15: back at about 60 fps; readout kept, admin builds only
