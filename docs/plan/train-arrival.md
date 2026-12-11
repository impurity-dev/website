---
status: done
summary: The way in by Tokyo commuter train through a circuit-board town to the voxel city.
feature: features/opening.md
---

# The way in by train

## Goal

The train builds round you out of the warp and rides through a small town toward a city being built
in the distance ([DESIGN.md](../DESIGN.md#first-person-played-by-typing)).

## Spec

- `visit/street/train.ts`, `passengers.ts`, `glass.ts`, `sky.ts`, `holograms.ts`, `neon.ts`;
  city side `realm/ocean.ts`, `circuits.ts`, `storm.ts`, `traffic.ts`, `searchlights.ts`; sound
  `kit/audio/train.ts`, `warp.ts`. A `District` may stage the city's build (`staging`) and set the fog
  (`air`).
- The ride, as the owner asked 2026-12-10: a look down at your hands on spawn; the car rocks;
  passengers better made and moving; thunder after lightning; passing trains heard; a few taller
  buildings; a grand bridge with ships under it; the far wards remade as circuits, bigger and
  varied; ads that come on as the city builds; the hidden computer parts tipped onto lit beds.

## Tasks

- [x] Tokyo train, the build from the warp, the town and the far city, boats, cars, moon, clouds.
- [x] Look down at your hands; the car rocks; passengers; thunder; passing-train sound.
- [x] Taller towers; the grand bridge with ships; the circuit skyline; the ads coming on.
- [x] The computer parts on lit beds, the view to them cleared.
- [x] Renamed the station ON-CALL; the door plate and conductor's lines.
- [x] Captures at both sizes.

## Verify

- `pnpm vitest --run src/lib/visit/street`; the ride watched at both sizes.

## Review

- **Changed:** the ride in, as above.
- **Look at:** the ride from the warp to the platform. The thunder and passing trains have not been
  heard by Claude: ear only.
- [x] Sign-off: accepted "fine for now" by the owner 2026-12-11.
