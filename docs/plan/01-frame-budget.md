---
status: inprogress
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
- **2** The banks depend on position and time only: bake into a small camera-fitted volume
  refreshed at a low rate; the town shader reads it instead of 20 steps of hashed noise a pixel.
- **3** Shade each pixel of the town shader once: a depth pre-pass, then the main pass at equal depth.
- **4** Lamps by tile or cluster instead of 16 per pixel (arcade pool and street).
- **5** Animate the arcade's people (5,016 cubes, about 3.4 ms of CPU a frame) from joint
  transforms on the GPU; delete the per-frame `figureMatrices` upload.
- **6** Per-frame waste: sorting the lamp pool, `JSON.stringify` change keys (scoreboard, neon),
  `packBlocks` allocation for the movers.
- **7** Resolution and MSAA as an adaptive scale driven by the readout, last.
- Every look must stay the same: 2 to 4 need the owner's eye.

## Tasks

- [x] 1 Readout: `engine/perf/{rolling,frame-perf}.ts` with tests, wired in `entry.ts`, `rendering.ts` (`setBanks`), `Viewport.svelte`.
- [ ] Owner runs the chase and the arcade with the readout and sends the numbers.
- [ ] 2 Fog banks as a volume.
- [ ] 3 Depth pre-pass.
- [ ] 4 Lamps by tile.
- [ ] 5 People on the GPU.
- [ ] 6 Per-frame waste.
- [ ] 7 Adaptive scale.

## Verify

`pnpm vitest --run src/lib/engine/perf`, `pnpm check`. By eye: Ctrl+Alt+P in the world shows the
readout; the `banks` and `pixels` buttons change the numbers. After 2 to 5, captures at 1600x900 and
390x780 beside the old ones, and the readout's frame time in both places.

## Review

- **Changed:**
- **Look at:**
- [ ] Sign-off:
