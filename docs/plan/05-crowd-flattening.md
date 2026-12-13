---
status: todo
priority: 5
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

## Tasks

- [ ] Reproduce with a capture (both sizes) and name the cause here.
- [ ] Fix it; a test that fails before and passes after (pure if it can be, else a shader test).
- [ ] Update `features/opening.md`; a planted bug in `scripts/mutations.mjs`.

## Verify

`pnpm vitest --run src/lib/visit/street src/lib/engine/shaders`, `pnpm check`, then captures.

## Review

Filled in when the work reaches `reviewing`.
