---
status: reviewing
priority: 3
summary: A puff of steam when you eat or drink at the stall and the bar.
feature: features/opening.md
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

- [x] The deed already exists (`menu.ts` `fed`): tested in `menu.test.ts` (one for the first bowl and cup; none for a repeat or refusal).
- [x] `StreetSet.acted` fires one `Whiff` (`whiff.ts`, pure shape and tests); `SteamPlume.place` moves the plume to the eyes.
- [x] Test: one fire gives one whiff that ends; still wisp under reduced motion.
- [x] Updated `features/opening.md`; planted bugs in `scripts/mutations.mjs`.
- [x] Seen live by the owner (2026-12-14): square artifacts in the steam found, fixed (grid-free waves in `steam.fragment.wgsl`, near fade). No scripted captures.

## Verify

- `pnpm vitest --run src/lib/visit/street`, `pnpm check`.
- Capture the stall and the bar at 1600x900 and 390x780 mid-puff.

## Review

Eating at the stall or drinking at the bar now sends a short puff of steam up past your eyes
(1.5 s; a still wisp with reduced motion). Look at it in the street after `eat` at `cd stall` and
`drink` at `cd cafe`. The street's other steam lost its square patches too (new shader waves).
Tested in `whiff.test.ts` and `menu.test.ts`; planted bugs in `scripts/mutations.mjs`.

- [ ] Sign-off
