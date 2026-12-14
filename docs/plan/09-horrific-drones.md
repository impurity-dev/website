---
status: todo
priority: 9
summary: The Watcher's drones become more horrific, keeping their beams and patrols.
feature: features/watcher.md
---

# More horrific drones

## Goal

Owner, 2026-12-10: drones patrolling particular routes: **keep, more horrific, keep their beams.**
(Owner, 2026-12-07: drones never fly into anything.)

## Spec

- Drones: `kit/watcher/flock.ts` (`DroneFlock`, `FlockFrame`), `flight.ts` (movement), `fleet.ts`
  (which are down: `ps`, `kill`), voxel shape in `engine/voxels/` (drone model), beams in
  `engine/effects/beam.ts` and `visit/city/ambush/beam.ts`. They are kept over the skyline
  (`engine/scene/skyline.ts`, `overTops`); the last of a dive (`DIVE_FREE`) is in the air you
  stand in.
- Horror, as concrete changes (pick all; each is a flag in the drone's look data, no new system):
    - a body that reads as an organ not a machine: a lens that is an eye with a slow lid, a thin
      cluster of limbs folded under it that unfold when it dives;
    - the beam flickers with a heartbeat, and a faint whisper at close range (sound: `kit/audio`);
    - patrol routes keep their lines but the drone **stops and turns** to face you at each end;
    - on `kill`, it falls twitching, not clean.
- Keep: the beams, patrol routes, that they stay over `Realm.air`, `hide` working under cover,
  `kill` dropping a real one and provoking the rest, and nothing ever locking.
- Budget: no more than +10% frame time in the street at 1600x900 (measure with the existing trace).

## Tasks

- [ ] Drone model: eye lens, folded limbs; unit test that its cubes stay inside its old bounds
      (so the skyline clearance test still passes).
- [ ] Beam heartbeat flicker; sound hook (`droneNear` mood), tests on the pure flicker curve.
- [ ] Patrol turn-to-face at route ends in `flight.ts`; test it never leaves `overTops`.
- [ ] Death animation; test `fleet` counts unchanged.
- [ ] Update `features/watcher.md`.

## Verify

- `pnpm vitest --run src/lib/kit/watcher src/lib/engine`, `pnpm check`.
- Captures of a drone above the street and in the city at both sizes; frame time before and after.

## Review

Filled in when the work reaches `reviewing`.
