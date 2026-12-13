---
status: todo
priority: 15
summary: A puff of steam when you eat or drink at the stall and the bar.
feature: features/arcade.md
---

# Steam when you eat or drink

## Goal

Owner, 2026-12-10: `eat` → `pstree` and `drink` → `top` stay, **and a puff of steam when you eat or
drink.**

## Spec

- `eat` and `drink` are the stall's and the espresso bar's verbs (`visit/street/menu.ts`,
  `stands.ts`, `cafe.ts`); each runs the shell's `pstree`/`top` teaching. The deed is already
  published as an event (the arcade uses `opening.acted`); the world reacts to events, so the
  puff is a **world effect driven by the deed event**, never called from the menu.
- Effect: a short burst of rising soft voxel puffs from the held bowl or cup toward the camera,
  fading in about 1.5 s. Reuse the alley's steam source (`visit/street/alive.ts`, "alley steam") for
  the particle look rather than a new system; spawn point is the stand's hands position in the
  first-person frame (in front of and below the eyes, over the arms).
- The arms already act (`ARM_DEEDS`, `cues.ts`): do not add an arm act; the steam rises in front.
- Reduced motion: a still wisp, no drift. Never blocks input; the prompt stays reachable.
- Must not play twice for one command; and `eat`/`drink` with nothing to eat still say their line.

```mermaid
flowchart LR
  term["eat / drink typed"] --> deed["opening.acted (deed)"] --> world["street world: steam burst"]
  deed --> shell["pstree / top teaching"]
```

## Tasks

- [ ] Find where `eat`/`drink` publish their deed (`menu.ts`) and add the deed kind if missing.
- [ ] The world listens (`visit/street/world.ts`) and spawns the burst; a pure `steam(t)` shape
      (opacity, height) with a unit test.
- [ ] Test: one deed gives one burst; none for a refused line; none under reduced motion drift.
- [ ] Update `features/arcade.md` and `features/opening.md` (the stall and the bar).

## Verify

- `pnpm vitest --run src/lib/visit/street`, `pnpm check`.
- Capture the stall and the bar at 1600x900 and 390x780 mid-puff.

## Review

Filled in when the work reaches `reviewing`.
