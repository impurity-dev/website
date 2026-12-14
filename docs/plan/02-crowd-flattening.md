---
status: reviewing
priority: 2
summary: Fix the flattened voxels on the people the tentacles reach.
feature: features/opening.md
---

# Fix: flattened voxels on people near tentacles

## Goal

Owner, 2026-12-12: **the tentacles on the people are having weird flattening effects on their
voxels that should not happen.** Not yet reproduced: first find which tentacle and which people.

## Spec

- Suspects: the town shader's per-cube scale chain (`town.vertex.wgsl`, the product `undone.scale *
built.scale * grown * running * shown * tucked * struck * fallenIn * size`) acting on person
  materials; a hole's tentacle (`holes.ts`, `Material.Grasp`, `struck`) rising through a walker's
  slot; the people's own gait (`people.ts`, `crowd.ts`, `movers.ts`).
- Find it first (capture a crowd beat near a hole, after the city wakes: State map → the street
  beat after `turn`), then fix at the cause; a person's cubes are never scaled non-uniformly.
- Rules: a test that no person cube's scale factors deviate from the cube's size in the
  pure part; the crowd test that nobody walks through built cubes still holds; holes stay clear of
  every way.

## Progress

2026-12-13: **found, owner saw it on the chase's creatures.** A turned person's tentacle
(`turned.ts`) was cubes 1.9 wide at the root laid one cube apart, so each sank about 90% into the
next and the stack read as flat slabs. Now each cube sits against the last (`fatAt`, `FAT` 1.5,
`THINNING` 0.05). Captured `beat:chase1` at both sizes: clean tapering stacks. The person's own cubes
were always uniform (`turned.test.ts`, "a person’s cubes stay cubes"); the hole's `Grasp` tentacle
was not the cause.

## Tasks

- [x] Reproduce with a capture (both sizes) and name the cause here.
- [x] Fix it; a test that fails before and passes after (`turned.test.ts`, tentacle cubes end to end).
- [x] Update `features/opening.md`; planted bugs in `scripts/mutations.mjs`.

## Verify

`pnpm vitest --run src/lib/visit/street src/lib/engine/shaders`, `pnpm check`, then captures.

## Review

The flattened look came from the turned people's tentacles: thick cubes laid one cube apart sank into
each other. They now lie end to end and taper. Look at the chasers: `beat:chase1` in the State map,
also on a phone. Tested in `turned.test.ts`; planted bug in `scripts/mutations.mjs`.

- [ ] Sign-off
