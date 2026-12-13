---
status: todo
priority: 18
summary: Sound and spray as a solved way rises out of the water.
feature: features/city.md
---

# Sound and spray as ground rises

## Goal

Kept 2026-12-10 ("keep, with item 2"): when a solved way rises out of the water, it should be heard
and felt: rushing water, stone grinding, spray.

## Spec

- A solved way rises (`visit/city/realm/terrain.ts`): near the walker it stands, behind it sinks.
  The hub writes `rising`; the city only reads it (`hub/` owns the state). Spray: `realm/spray.ts`
  already exists; sound: add a voice in `kit/audio/` driven by an event.
- Event: the city publishes `city.rose` (way id, distance to the walker, 0 to 1 rise) when a
  stretch's height crosses a threshold, **throttled** to at most 4 per second; sound reads it.
- Sound: low grind (filtered noise, 80 to 200 Hz) plus a short splash burst, louder nearer, panned
  by bearing; silent when far. Spray: raise `spray.ts`'s emitter rate with the same value.
- No effect when the way is already risen on arrival, and none under reduced motion's spray.

## Tasks

- [ ] `terrain.ts`: pure `riseEvents(prev, next)` returning crossings; unit test (throttle, distance).
- [ ] Publish `city.rose` through the city's bus messages (`realm/messages.ts`).
- [ ] Sound voice in `kit/audio` and spray scaling in `spray.ts`; level and gain tests.
- [ ] Update `features/city.md`.

## Verify

- `pnpm vitest --run src/lib/visit/city/realm src/lib/kit/audio`, `pnpm check`.
- A capture of a way rising; the sound by ear, owner only.

## Review

Filled in when the work reaches `reviewing`.
