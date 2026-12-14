---
status: todo
priority: 8
summary: Draw the beats the story only tells: the safehouse sweep, the drone dive, the run's wave, dive and beam.
feature: features/opening.md
---

# Draw the told beats

## Goal

Kept 2026-12-10. Some beats of the opening are only told in words by the crew, not shown. Show them
in the world, in first person.

## Spec

- The beats are states in `visit/story/story.ts` (pure; it tells, never read for positions); words
  in `script.ts`; diagrams in `docs/machines/opening.md`. The world builds from events (`opening.*`
  from `app/publish.ts`) or asks `opening.where` when built late.
- **Draft: the four beats below are Claude's reading of the owner's one-line list; confirm each
  against `script.ts` and with the owner before building.** Four to draw, each a world effect for the beat, no new beat states:
    1. **Safehouse sweep:** (`visit/later/safehouse.ts`) a searchlight and a slow drone sweep past the
       window.
    2. **Drone dive:** a drone drops at the visitor on the line it is told; ends before the next beat
       (`visit/later/approach.ts` is the run to the harbour).
    3. **The run's wave:** a wall of water or signal rolling behind during the causeway run.
    4. **Dive and beam:** the drone's dive and the eye's beam on the run's last leg.
- Constraints: `quiet` mode has no eye, beam or drones in the tutorial's other beats; never fly into
  anything (`engine/scene/skyline.ts`); reduced motion shows a still frame; nothing blocks the
  prompt.

## Tasks

- [ ] For each beat, find its `StoryFact` and add the world reaction (a short effect with a pure
      timing function and a test that it starts once and ends before the next beat).
- [ ] `skip` mid-beat leaves no effect behind (test the teardown through `DisposableManager`).
- [ ] Captures of each at both sizes. Update `features/opening.md`.

## Verify

- `pnpm vitest --run src/lib/visit/later src/lib/visit/story src/lib/app`, `pnpm check`.

## Review

Filled in when the work reaches `reviewing`.
