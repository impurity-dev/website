---
status: todo
priority: 13
summary: The journey's camera, cinematics, kill animations and pacing get a pass.
needs: [horrific-drones, told-beats-drawn]
feature: features/movement.md
---

# Journey cinematics: camera, kill animations, pacing

## Goal

Owner, 2026-12-12: **the journey needs work on camera, cinematics, kill animations and pacing.**
(Owner, 2026-12-10: the camera itself is good; this is how it is used at the beats.) Scope was not
narrowed by the owner; the Spec below is a first reading, and each part is checked at sign-off.

## Spec

- **Camera at beats** (`engine/cameras/`: `head.ts`, `gesture.ts`, `CameraController`): a small
  table of framed moments (lift rises, drone dive, eye turning, a ward's first sight, the tower)
  in the same shape as the gesture table: event in, framing out. The head still turns first and
  never jumps; flights start from `CameraController.head()`; never under reduced motion.
- **Cinematics** (`realm/intro.ts` is the model: pure, any key skips): a short framed cut for
  the beats that have none, drawn by `told-beats-drawn`. Each is skippable and never holds the
  terminal prompt shut.
- **Kill animations:** the drone's fall is `horrific-drones`' (it comes first). This plan adds the
  moment around a `kill`: a beat of camera on the drone, then release. The Watcher's kills in the
  chase use the same table.
- **Pacing:** a list in the Review, from `non-engineer-walk`'s findings, of every stretch of dead
  time over a set length, and for each one what is done (shortened, cut, filled). Numbers are named
  constants with tests; nothing is made slower to fit a cut.
- Never changes: `skip`, `ghost`, `blackout` and `/resume` work during any cut; the prompt is
  always reachable; first person only (arms and deck are all of you that is seen).
- Not built: new music (`sound-pass`), new places (`places-redesign`).

## Tasks

- [ ] Framing table in `engine/cameras/`, pure, with a test that no framing jumps the head and
      that reduced motion gets none.
- [ ] Wire the table to the beats named above over the buses; test each event picks its framing.
- [ ] Cuts for the beats `told-beats-drawn` draws; test each is skippable by any key.
- [ ] The moment around a `kill`, for drones and the chase; test the prompt stays reachable.
- [ ] Pacing pass from `non-engineer-walk`'s findings; tests on the changed constants.
- [ ] Update `features/movement.md` and `features/city.md`.

## Verify

- `pnpm vitest --run src/lib/engine/cameras src/lib/visit/city`, `pnpm check`.
- Captures of each framed moment at 1600x900 and 390x780; play the journey end to end once.

## Review

Filled in when the work reaches `reviewing`.
