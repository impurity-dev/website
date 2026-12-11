---
status: reviewing
summary: First person everywhere, typed steps, the visor and quick-time events on the walk; try it end to end.
feature: features/movement.md
---

# First person and the journey

## Goal

One run from "Hack in" into a section and out, never leaving first person. The camera is the
visitor's eyes everywhere; it moves only for something typed or seen happening to you; typing a
name turns you to it; looking at a thing offers what to type.

## Spec

- `app/world/head.ts`, `walker.ts`, `entry.ts`, `Viewport.svelte`, `Visor.svelte`;
  `kit/waypoints` for typed `step` and `turn`; `engine/cameras/` (one lens per screen shape, the
  log never moves the view, no lean, zoom or orbit; legs and arms are [wrist-deck](wrist-deck.md)).
- Offers: the commands glow over the prompt (`story/offers.ts`, `shell`), never buttons.
- Walk events: `visit/city/ambush/` (eye and drones; see [journey-quick-time](journey-quick-time.md)
  for the harder tuning to come). Journey content is [journey-content](journey-content.md).
- Owner's answers, 2026-12-10: camera good (the cooler visor is [visor](visor.md)); typed steps and
  looking-offers-the-command right as is; journey pace, summit view and the long run kept.

## Tasks

- [x] First person everywhere; the head turns to typing; looking offers commands.
- [x] `step` and `turn`, the visor, quick-time events on walks.

## Verify

- `pnpm vitest --run src/lib/app/world src/lib/kit/waypoints`, `pnpm check`.
- Play: Hack in, walk to a section and out, at 1600x900 and 390x780.

## Review

- **Changed:** you never leave first person; typing a place name turns your head, then you walk.
  Looking at a thing shows the command to type over the prompt. Watched stretches on the walk
  challenge you when you move.
- **Look at:** the whole run from "Hack in" to a section and back; the camera on a phone.
- Owner, 2026-12-11: "looks fine for now" covered the wards, street and train; this one's camera
  and quick-time events were not named: please confirm.
- [ ] Sign-off: the owner accepts, or says what to change.
