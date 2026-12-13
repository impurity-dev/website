---
status: done
priority: 4
needs: [watcher-maw]
summary: The fall becomes a real fall in three legs: spinning voxels all round, the city (buildings, cars, people) falling into the maw with you, the dodges as objects in it, and your legs seen.
feature: features/opening.md
---

# The fall: a real fall, in legs

## Goal

Owner, 2026-12-12: the shutter jump needs **voxels spinning down all around, and buildings, cars,
people falling into the mouth with you; the things we dodge are objects in the fall; the fall has
legs in it (decided: both your legs seen, and the fall in stages) so it looks like we are legit
falling.**

## Spec

Today: `visit/street/fall.ts` is one clock from the beat `fall` (`FALL`, `QUICK` = slab, lash,
block; `fallingAt` the camera; `FALL_SECONDS` 16; `RIFT` the portal); the shutter's slats fall
(`alive.ts`, `SHUTTER`), the street falls away a stretch at a time (`fallenIn` in
`town.vertex.wgsl`), the great mouth is under it (`MOUTHS[0]`, `GNASH.chomp`). Nothing else is
falling; the three attacks fly at you alone.

```mermaid
flowchart LR
  edge["leg 1: off the edge<br/>shutter, street end, cars and people shed"] --> wall["leg 2: the chasm<br/>buildings tear loose, tentacle from the wall"]
  wall --> maw["leg 3: the maw<br/>everything falling in, eyes in the throat"]
  maw --> rift["portal (RIFT)"]
```

- **Legs of the fall** are data in `fall.ts` (`FALL_LEGS`: from, seconds, what is falling, the
  camera's tumble, its quick-time event), on the one clock: no new machine states; the three
  `QUICK` events become the three legs' events, in the same order and times.
- **Debris all round:** a swirl of voxels spinning down round you (instanced cubes on a pure,
  seeded path: `fallingDebris(t)`, a helix that tightens toward the maw), thicker each leg, drawn
  with the `town` kit's cubes in the street's palette; none ever inside the camera's near plane.
- **The city falls with you:** buildings' loose blocks, cars (`traffic.ts`) and people (`people.ts`)
  tumble down the chasm, carried by the same pure path with a spin each, ending in the maw (they
  vanish as the jaws close on the chomp, `GNASH.chomp`). Cap the count for the budget; the
  rest of the street keeps sinking as now.
- **The dodges are fall objects:** the slab, the lash's tentacle and the block are bodies in the
  same stream (same path, lit outline, bigger), so what comes at you has been falling beside you;
  `attackAt` keeps its flight and the quick-time rules stay (typed in time = clear).
- **Your legs:** `engine/viewmodel/legs.ts` gets a `falling` pose (dangling, kicking, trailing the
  wind) shown below the view the whole fall; arms and deck stay as now (rule: your arms and the
  wrist deck, now legs only in the fall and over a thing ahead).
- Keep: nothing ever locks (`skip`, `ghost` work), the camera stays first person, reduced motion
  freezes the swirl and keeps the bodies, the fall's length (`FALL_SECONDS`) unless the owner
  says. Budget: no more than +10% frame time in the fall at 1600x900.
- Not built: sound for the fall (see `sound-pass`); eyes in the fall are in
  [watcher-maw](03-watcher-maw.md).

## Tasks

- [x] `fall.ts`: `FALL_LEGS` and `fallingDebris(t)`, pure; tests: the same every time, never within
      the near plane of `fallingAt(t)`, bodies end in the mouth, the dodges' times unchanged.
- [x] Bodies for buildings' blocks, cars and people on the path; test the counts and budget.
- [x] The three attacks drawn as stream objects; tests that `attackAt` flights still hit at their `at`. (Each attack is seen falling beside you for `COMPANION.lead` s, then takes over where `attackAt` starts it; `attackCompanions`.)
- [x] Debris swirl in the town shader or a thin-instance mesh; shader test it moves no street cube.
- [x] Legs pose in `viewmodel/legs.ts`; test it only shows during the fall. (Boots seen between the arms in the captures.)
- [x] Update `features/opening.md` and `docs/machines` if a state changes.
- [x] Captures of each leg at both sizes (State map: `beat:fall`); frame time before and after. (Taken through the fall at both sizes; frame time sits at the 60 Hz cap, 16.8 ms mean, no exceptions.)

## Verify

- `pnpm vitest --run src/lib/visit/street src/lib/engine/viewmodel`, `pnpm check`, then format,
  lint, test.
- Look at State map → `beat:fall`, all three legs, then through the portal.

## Review

- **What changed:** the jump off the shutter is now a fall. Cubes of broken street spin down all
  round you, thicker each leg; cars, building blocks and people drop into the great maw beside you;
  each thing that comes at you (slab, tentacle, block) is seen falling beside you first; your boots
  kick below the view. Dodge words and times are as before; reduced motion freezes the swirl.
- **Look at:** State map → `beat:fall`, all three legs, then the portal. Is the swirl thick
  enough? Are the boots wanted (they sit between the arms)?
- **Where:** `visit/street/fall.ts`, `engine/effects/debris.ts`, `engine/viewmodel/legs.ts`;
  doc: `features/opening.md`.
- [x] Sign-off (owner, 2026-12-12)
