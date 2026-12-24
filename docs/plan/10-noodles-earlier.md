---
status: todo
priority: 10
summary: Move the noodle stall earlier on the street (it sits at 61–70, pinned by the chase), so the first walk is not "nothing, then everything, then nothing, then the arcade".
feature: features/opening.md
---

# The noodle stall, earlier on the street

## Goal

Owner, 2026-12-21 and 2026-12-22: "the noodles are still directly across from the cafe. Move it up", "the noodles still need to be earlier on the street", and the road feels like "nothing, THEN everything, then nothing, then arcade. Space it out." During plan 03 the stall could not move, so the early road (0–60) was filled with people, vending machines, signs and a warm light instead. The owner has not said that is enough; this plan moves the stall itself. Do it only on the owner's say.

## Why it is pinned

Tried in plan 03 (stall to 48) and reverted: the chase is laid on the stall.

- `STALL.s = 61` in `visit/street/layout.ts` (the stall covers 61–70); `STANDS.stall = 49` is only the walk mark before it.
- Chase leg 2 (`ways/street-chase.ts`, runs 84→64) carries the `stall` way and the keychain `swing` tool; leg 3's passages sit at 47–67.
- `STRETCHES` and `FALL_FOOT` (70, where the street collapses) are set from the same numbers.
- Moving the stall alone failed: a mouth reaching into a chase way, the chase's monotone check, and the street-collapse constraints.

## Spec

- **Owner, 2026-12-23:** the stall goes to **s 30–39, on the right**, and **the early-street fill stays** (only pieces that overlap the stall are nudged).

- Decide where it goes (the owner: "earlier", not across from the cafe at `CAFE.s`); keep a walk's gap between it and the cafe and the first alley (118.5).
- Move `STALL.s` and its things with it: cook, `ramen` and `noodles` signs, steam (`STALL_STEAM`), the dogs (`STALL_DOG`), stall light, the crowd's stall lane, `LOOK_AT.cook`.
- Re-lay chase legs 2 and 3 on the new place: the `stall` way and the keychain swing tool, the passages now at 47–67, `STRETCHES`, `FALL_FOOT`, and what the collapse needs of them. Keep the chase's rules (monotone, nothing in the head's or body's way on any hop: `town/clearance.ts`).
- Take back what plan 03 put into 0–60 where it now crowds the stall (early people, vending at 20 and 33, signs, crowd zone starts `left.from 22` / `right.from 24`).
- Docs: `features/opening.md` (the street), `features/movement.md` and `machines/` if a way changes.

## Built on plan 04 (visor, lock, camera)

Plan 04 is finished (owner, 2026-12-23); what it built is in `docs/features/visor.md`, `docs/features/opening.md` and
`docs/machines/watcher-and-fight.md`. Use these pieces, don't rebuild them:

- Moving the stall moves the chase's ways: re-point `WAY_AIMS` (the visor's crosshairs and the radar's way dots) for the moved ways, and check that the chase2 and chase3 mouths (`MOUTHS`) still break out in sight; the visor's mouth scan (`StreetSet.sight` with `maw`) follows them.
- The run's fights at the stall keep the 04 lock (scan by pid, `kill` turns it), nothing to change, but the integration sweeps in plan 11 should be rerun after the move.

## Tasks

- [ ] Ask the owner where the stall goes, and whether the early-street fill stays.
- [ ] Move `STALL` and its dependants (signs, steam, dogs, cook, light, crowd lane, looks); the test that proves it is `street.test.ts`.
- [ ] Re-lay chase legs 2 and 3, `STRETCHES` and `FALL_FOOT`; proven by `street-chase.test.ts`, the street-collapse tests and the clearance integration test.
- [ ] Re-balance 0–60 so the road is spaced out, not empty then full.
- [ ] Update the docs above.

## Verify

`pnpm vitest --run src/lib/visit/street`, `pnpm test:integration`, `pnpm verify`. Captures are not possible on the usual machine (headless WebGPU draws the 3D black): the owner walks the road once normally and once under reduced motion, and runs the chase through the stall.

## Review
