---
status: inprogress
priority: 20
summary: The arcade gets structure (vault, columns, bays, an unreachable gallery), moving machines and one palette.
feature: features/arcade.md
---

# The arcade upgraded

## Goal

Owner, 2026-12-14: the arcade less boxy, a more interesting structure (maybe an upstairs we can't
go up to), more movement, more uniqueness to the machines, and a look that is uniform. Chosen:
**cool synthwave palette** (cyan, magenta, amber, violet) and **lining inside the existing
rectangle** (`ROOM`, `ARCADE_ROOM`, the street's carve and the closure tests stay).

## Spec

- One theme (`visit/arcade/theme.ts`; `ARC_*` in `chunks/palette.wgsl`, taken by `town` when a skin is
  indoors, `glass` when calm): lamps, signs, karts, accent wash, glass and every neon cube.
- Structure (`structure.ts`): vault ribs, round columns, left-wall bays, a halo, a gallery over
  the back wall (y 9, above the routes' band), a spiral stair chained off at its foot, people up there.
- Machines: five cabinet `shape`s (tower, racer, stack, gunner, pad), three pinball variants.
- Motion (`motion.ts`, `moving` skin): claw loop, pinball balls and flippers, a mirror ball; plus
  wheeling beams and a chasing light in the lamp pool. Reduced motion holds still.

## Tasks

- [x] Theme; shader indoor palette; glass; lamps, signs, karts read it (`theme.test.ts`).
- [x] Structure and gallery, pane guards, `upstairs` thing, people on the gallery (`structure.test.ts`).
- [x] Unique cabinet shapes and pinball variants; Storybook structures for each.
- [x] Movement: `motion.ts`, the `moving` skin, lamps (`motion.test.ts`).
- [x] Docs (`features/arcade.md`), planted bugs in `scripts/mutations.mjs`.
- [x] Unique features for the booth, counter and change machine.
- [ ] Captures at 1600x900 and 390x780 (front room, gallery, each machine).

## Verify

`pnpm vitest --run src/lib/visit/arcade`, `pnpm check`, then `pnpm verify`; captures of the changes.

## Review

Not yet written.
