---
status: inprogress
summary: The journey's watched stretches come more often and give less time.
feature: features/city.md
---

# Harder quick-time events on the journey

## Goal

Owner, 2026-12-10: the quick-time events on the journey should be **harder: more often and
shorter.** (The chase's own time to type was already tuned; this is the city's walk.)

## Spec

- The walk's events are the `ambush/` module (`visit/city/ambush/`): `zones.ts` lists the watched
  stretches (pure data, worked out from the walking map); `ambush.ts` is the machine that notices
  you entering one; `beam.ts`, `direct.ts` and `Meter.svelte` show it.
- Today: eye on lift, ledger, yards; drones on gateway, canal, keyway. First of each is always,
  then by chance. The eye challenges **moving**, never standing still; a drone dives at once and
  `hide` works under cover. Lose: signal and back a landmark, or a moment reeling. Nothing shuts.
- Change, as named constants at the top of `zones.ts`/`ambush.ts`, each with a test:
  - **More often:** raise the chance after the guaranteed first (`CHANCE`), and add one watched
    stretch to the causeway's far half (the causeway stays event-free until the walk is learned:
    keep the first crossing clear).
  - **Shorter:** cut the clear spell and the answer window by about a third; the drone's dive
    warning gets shorter by the same. Record the old and new numbers in the Review.
- Never changes: `ghost` and the Watcher's safe spell are never challenged; touch devices are
  never challenged by a trip; nothing locks (`skip`, `cd`, `/resume` work).

## Tasks

- [x] Read the current constants in `zones.ts` and `ambush.ts`; list them in the Review as "was".
- [x] Change them as above; extend `ambush.test.ts` for the chance, the window and the new stretch.
- [x] A seeded full run of the journey in a test: an average of at least one event per two
      stretches, and the walk is still winnable by standing still, by `hide`, and with `ghost`.
- [x] Update `features/city.md` (On the way).
- [ ] Play the causeway to the tower in `pnpm preview`, desktop and 390x780.

## Verify

- `pnpm vitest --run src/lib/visit/city/ambush`, `pnpm check`.
- Play the causeway to the tower in `pnpm preview` once, on desktop and at 390x780.

## Review

Draft; written up for sign-off once the play-through is done.

The walk's watched stretches come more often and give less time. Only the walk changed: `cd`
trips, the opening and the districts keep their old numbers.

| What                        | Was                     | Now                                  |
| --------------------------- | ----------------------- | ------------------------------------ |
| Chance a stretch is watched | 0.35                    | 0.7                                  |
| One is sure after           | 3 missed (every 4th)    | 2 missed (every 3rd)                 |
| Eye looks away              | 4.5 s                   | 3 s                                  |
| Time to type the answer     | 2.5 s + 0.35 s a letter | two thirds of that                   |
| Watched stretches           | 6 (lift to keyway)      | 7: an eye on the causeway's far half |

- **Drone warning:** a drone has no warning of its own; it dives at once, so its only warning is
  the answer window, which got the same cut.
- **Causeway:** the new stretch is watched only after a first hunter has been met, so the first
  crossing stays clear; it bites on the way back. Say if you want it earlier.
- **Fits:** crossing a stretch at a walk takes about 2.6 s, inside the 3 s clear spell, but with
  less to spare than before.
- **Seeded run** (100 walks harbour to tower): 0.69 of stretches watched (was about 0.45); an eye
  never catches someone who waits for it; a ghost is never challenged.
- **Not yet done:** the play-through in `pnpm preview` (desktop and 390x780).
