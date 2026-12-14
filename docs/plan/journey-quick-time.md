---
status: done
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

## Verify

- `pnpm vitest --run src/lib/visit/city/ambush`, `pnpm check`.
- Play the causeway to the tower in `pnpm preview` once, on desktop and at 390x780.

## Review

The play-through in Verify (causeway to tower, desktop and 390x780) was not run by Claude; the owner reviewed it and signed off.

**Was, then now** (all in `ambush/`; `cd` trips and the opening keep the shared numbers):

| Thing                               | Was                            | Now                                   |
| ----------------------------------- | ------------------------------ | ------------------------------------- |
| Chance a stretch is watched         | 0.35 (shared `RULES`)          | `CHANCE` 0.6                          |
| Sure to be watched                  | every 4th, never twice running | `GUARANTEE_EVERY` 3, no rest rule     |
| Eye's clear spell                   | 4.5 s                          | `WALK_SWEEP.clear` 3 s                |
| Time to type the answer, drone dive | 1x (2.5 s + 0.35 s a letter)   | `WINDOW` 2/3 of that                  |
| Watched stretches                   | 6                              | 7: a drone on the causeway's far half |

**To decide:** the causeway stretch is `later`: it waits until another stretch has been met, to
keep the first crossing clear. A first run therefore only sees it on a return to the harbour. Say
if you want it elsewhere, or on the first crossing after all.

Safe by test: a walk across a stretch (2.6 s) still fits in the 3 s clear spell; standing still
and `ghost` still win a seeded run of the whole journey.

- **Changed:** the walk's watched stretches come more often and give less time (table above).
- **Look at:** walk the causeway to the tower; the eye's clear spell is shorter.
- [x] Sign-off: the owner accepts, or says what to change.
