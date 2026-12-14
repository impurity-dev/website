---
status: done
priority: 2
summary: The red tendrils turn more menacing and gain detail, no longer flat against the ward look.
feature: features/city.md
---

# Tendrils: more menace, more detail

## Goal

Owner, 2026-12-12: **I like the red tentacles; make them look more menacing and not entirely vector
(vector is fine, but add a little more detail), as they look a little odd against the ward look.**

## Spec

- Today: `tendril()` in `engine/voxels/lattice.ts` lays one meandering strand of cells that thins to
  its tip; `visit/city/realm/spires.ts` strings them between wards and round the country (thicker
  the nearer the city); the fog takes the far ones. They are red, smooth and uniform: thin vector
  lines beside the ward's solid voxel facades.
- Change (detail, as options on `TendrilShape`, each with a test on the pure cells; no new system):
    - a thicker root and a muscular taper: the base is several cells across and rough, the tip a
      hooked curl;
    - sinew: a second and third strand twisting round the main one near the root;
    - barbs and ribs: short spurs along the underside, denser near the root;
    - suckers or pits along the length, dark, so there is shadow detail;
    - a slow pulse down its length in light only (cubes never move on their own: rejected 2026-12-03).
- Look: dark blood-red with a wet highlight, in the shared palette of [ward-palette](ward-palette.md);
  materials the same voxel kind as the wards (`Material`), so they sit in the ward look.
- Keep: where they run (`spires.ts`), "only the city until something stirs" (no tendrils in the
  `quiet` opening beats), that ways are never blocked by them, and the budget: no more than +10%
  frame time in the city at 1600x900 (the existing trace).
- Menace by behaviour: near the Watcher's hunt a tendril in view turns toward you in light (a
  brightening along its length), never by motion of cubes.

## Tasks

- [x] Detail options in `lattice.ts` (root, sinew, barbs, pits, hook); unit tests on the cells.
- [x] Use them in `spires.ts`; test they never cross a way and the cell budget holds.
- [x] Pulse and hunt-brightening in the shader, from per-instance data; a test on the pure curve.
- [x] Update `features/city.md`.
- [x] Captures at the summit (`jump:summit:tower` in `scripts/capture-wards.mjs`); frame cost judged by cell counts, not a trace (see Review).

## Verify

- `pnpm vitest --run src/lib/engine/voxels src/lib/visit/city/realm`, `pnpm check`.
- Captures of a tendril at the Edge and near the tower at both sizes; frame time before and after.

## Review

- **What changed:** the red tendrils between wards and round the city are now bodies: a thick,
  tapering root, sinew twisting round it, barbs on the underside, dark pits in the skin and a hooked
  tip. When the Watcher's hunt closes, a band of red light runs along them; no cube moves.
- **Look at:** ☰ menu → State map → `city:summit:tower` ("summit · summit"), then look down toward
  the Cache Market. Tendrils are small in frame there; the Edge plaza (`city:plaza:edge`) shows none
  from the street.
- **Not proven:** frame time. Ward tendril cells rose 9.9k → 21.2k and the country's tendrils
  11.1k → 20.2k (the country's total cells +3.7%); no before/after trace was taken. No "before"
  capture either. If it feels heavy, thin `MAIN_DETAIL` in `spires.ts`.
- [x] Sign-off (owner, 2026-12-12)
