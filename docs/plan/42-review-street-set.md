---
status: todo
priority: 42
needs: [review-up-app-screens]
summary: Review StreetSet, the 700-line god object that owns the city's clocks, lights, crew and mouth bursts, and give each clock an owner.
feature: features/opening.md
---

# Review: `visit/street/street-set.ts` (StreetSet)

## Goal

The biggest cause of "I change one thing and another glitches": every chase effect that needs the street's time goes through this one class, and it re-derives what has happened from the beat's name.

Owner, 2026-12-28: "everytime I ask to do something, it's making it more glitchy. Give me the major files to review that look really bad and violate our isolation OOP principles." This plan is
the file-by-file review, to be walked through 1:1, and the refactor that follows each decision. **Nothing is changed until the owner has decided each point in "For the 1:1".**

## Evidence (read at 2026-12-28; line numbers move)

- **Size:** 702 lines, 50 imports, about 48 members. `eslint max-lines` already sits at its limit (the last change had to shave a line to pass).
- **Nine separate nullable clocks** (`alive` l.139, `falls` l.140, `shutter` l.141, `span` l.143, `pit` l.148, `ledge` l.149, `turning` l.152, `falling` l.163, `opened` l.164), each set by `wake()` (l.467-490) from the beat's name with `since(from, this.at, this.turned)`, and each ticked in `update()` (l.568-660).
- **`wake()` encodes the story's order inside the street**: `clock(this.span, 'chase6')`, `clock(this.ledge, 'chase7')`, and a special case `this.pit = this.at === 'chase5' ? (keep ? this.pit : undefined) : clock(this.pit, 'chase5')` (l.481), plus `this.at === 'chase5' && this.pit === undefined && landedOnSecond(...)` in `update` (l.578). One beat name decides several clocks in three places.
- **String beat checks** in the class: `this.at === 'ride'` (l.315), `'chase5'` (l.414, 426, 481, 578), `ON_THE_WAY.includes(this.at)` (l.244, 538), `BEHIND`/`STEADY_LEGS` sets (l.60, 65).
- **Public mutable state read and written by others**: `at`, `alive`, `stared`, `turning`, `engaged`, `eye`, `falling`, `aside`, `along`, `shown`, `time`. `StreetPeople` writes `host.engaged` (street-people.ts l.327).
- **It makes chase decisions**: `burst()` (l.410) picks which mouth and when; `quietAt(this.at, this.pit)` (l.412, 426) holds the mouth still; `spectate()` (l.376) runs the moments; `plunging()` (l.392) the fall.
- **Closures as services**: `this.parts.crew.cleared = (slot, who) => ...` (l.218), `take` passed as `takes: { begin: this.take }` (l.195).

## What it breaks

Rules this review measures against (`AGENTS.md`, `docs/CODEQUALITY.md`, owner 2026-12-28 plan 07 review): one owner for each thing that has
stages; objects with members, never a function returning an object of functions; a class takes `props` and reaches other
objects only through a narrow, typed surface, never the whole parent; change things over the buses, not by calling rule
objects; a kind is a class that knows what it does, never a string another file switches on.

- One owner for each thing with stages: nine clocks have none, so their order is implicit in `wake()`.
- The class is three things at once (the renderer's clocks, the chase's rules, the street's furniture), so a change to one forces a read of all.
- Others reach into its fields instead of being told over a narrow surface.

## Spec

```mermaid
flowchart LR
  beat["beat (story fact)"] --> clocks["CityClocks<br/>one class: alive, falls, shutter, span, pit, ledge, turning, falling, opened"]
  clocks -->|"read-only snapshot each frame"| set["StreetSet<br/>draws, no rules"]
  clocks --> mouth["MouthBursts<br/>which mouth, how long ago, quiet gate"]
  set --> parts["StreetParts (draw only)"]
```

- **`CityClocks`** (new, `visit/street/town/clocks.ts`): holds the nine clocks, `begin(beat)`, `step(dt)`, `wake(at, mood)`; each clock is a small `Clock` (the existing `Stopwatch`/`Ease` in `entity/timers.ts` are the start) with its own start beat, so `wake()` is a table, not a method.
- **`MouthBursts`** (new): owns `burst()`, `quietAt`, `mouthSeen`, the pit's landing check; `StreetSet` only asks it for the numbers.
- `StreetSet` keeps drawing: `update` calls the parts, with no `this.at === 'chaseN'` left in it.

## For the 1:1

Each is a decision for the owner before any code moves:

1. Is a table of clocks (`beat -> clock`) the right shape, or should each clock be a state machine (`docs/machines/`)? Plan 07's review asked for machines wherever there are stages.
2. The pit's start (landing on the second roof) depends on where you stand, not on a beat. Does that belong in the clock (fed `aside`/`along`) or in the story as a fact (`roof2`)?
3. `StreetSet` is also the thing `StreetPeople` and `FrameSystems` call. Do we accept a read-only `StreetView` interface now and cut the rest in plans 14 and 18?
4. May `wake()`'s "a world built late finds it long done" rule (`since`, `LONG_AGO`) stay, or should a late world be built from a single saved snapshot instead?

## Tasks

- [ ] **1:1 decisions** recorded here under "Decided".
- [ ] **`CityClocks`**: the nine clocks and `wake` as a table; tests for each beat order, a world built late, and a skip (`street-set.test.ts`, new `clocks.test.ts`).
- [ ] **`MouthBursts`**: `burst`, the quiet gate and the pit landing out of `StreetSet`; tests as `mouth.test.ts` has them.
- [ ] **No beat strings left in `street-set.ts`** (a test greps it); file under 450 lines.
- [ ] **Docs:** `features/opening.md` (street files table) and `docs/machines/opening.md` if a clock becomes a machine.

## Verify

- `pnpm vitest --run src/lib/visit/street`, `pnpm check`, `pnpm lint`, `pnpm depcruise`, `pnpm verify`.
- By eye, the owner's: ☰ menu → State map → group **Chase** → every leg: the city's red, the falling street, the pit and the mouth bursts all happen as before.

## Review

Empty until the plan is `reviewing`.
