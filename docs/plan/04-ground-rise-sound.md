---
status: reviewing
priority: 4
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

- [x] `terrain.ts`: pure `riseEvents` returning the nearest crossing, `RiseThrottle` (4 a second); unit tests.
- [x] Publish `city.rose` through the city's bus messages (`realm/messages.ts`); `entry.ts` adds the pan.
- [x] Sound voice (`kit/audio/rise.ts`) and ground spray (`spray.ts` `splash`); level and pan tests.
- [x] Three owners of colour (owner, 2026-12-14): `OUR_LIGHT`, `LAMP`, `BONE` in `chunks/palette.wgsl`;
      world's warm whites became lamp-light, ours is the only warm white, the Watcher's reds read
      `CRIMSON`/`BLOOD`; `palette.test.ts` keeps the owners apart.
- [x] Update `features/city.md`, `rendering.md`, `sound-and-mood.md`, `opening.md`.

## Verify

- `pnpm vitest --run src/lib/visit/city/realm src/lib/kit/audio`, `pnpm check`.
- A capture of a way rising; the sound by ear, owner only.

## Review

**What changed.** When a solved way rises out of the water you now hear stone grinding low and a
splash, louder the closer it is and on the side it comes from, and spray is thrown where it
breaks the surface (none if you asked for less motion, none for a way already risen). The city also
has three colours with one owner each: what we make is the one clean warm white, the brightest
light; the world is steel, rust, brick and dim orange lamps (its former warm whites are now
lamp-light); the Watcher is crimson, blood and ember, with bone for its teeth. A test keeps them
apart.

**Look at (build with `ADMIN=true`; ☰ menu → State map → City journey → `causeway`; for the
Watcher's red, City waypoints → `tower`):** a way rising beside a street (white ground against orange lamps), a tendril
(red), and the spray colour. **Listen:** walk a solved way, near and far. Captures not yet taken.

- [ ] Sign-off
