---
status: todo
priority: 25
summary: Review bottom-up 10 of 26, kit: audio; 27 files, 4682 lines.
needs: [review-up-kit-watcher]
---

# Review bottom-up 10 of 26: kit: audio

## Goal

The synth, mixer, beds and effects. It imports the watcher (an upward lean) and has a groove↔jukebox cycle.

Owner, 2026-12-28: review bottom up, and start to untangle this: collections of files from the simplest components to the most complex, so each is untangled before what stands on it. The earlier top-down reviews (the god objects: StreetSet, Chase, WorldHost) come last, once everything they stand on has been walked.

This tier is **27 files, 4682 lines, 6 over 300 lines (⚑)**. It may import only earlier tiers (`core/data`, `core/lifecycle`, `engine/math`, `kit/watcher`). Nothing is changed until the owner has decided each point in "For the 1:1".

## Spec

The collection to review is the table below.

Walk it in the order below: **Lv** is the file's depth among this tier's own imports (0 imports nothing here; a higher level stands on lower ones). **Used by** counts every file in `src/lib` that imports it, **Imports** what it imports. A file with a high Used by is the costly one to change; read it with its co-located `*.test.ts` and `_stories/`.

| Lv  | File                                     | Lines | Used by | Imports |
| --- | ---------------------------------------- | ----- | ------- | ------- |
| 0   | `kit/audio/audio-repository.ts`          | 20    | 2       | 1       |
| 0   | `kit/audio/beds/machines.ts`             | 81    | 2       | 0       |
| 0   | `kit/audio/beds/score.ts`                | 60    | 8       | 0       |
| 0   | `kit/audio/beds/theme.ts`                | 50    | 2       | 1       |
| 0   | `kit/audio/effects/effects-attack.ts`    | 108   | 1       | 0       |
| 0   | `kit/audio/effects/effects-glitch.ts`    | 35    | 1       | 0       |
| 0   | `kit/audio/mixer/audio-room.ts`          | 43    | 2       | 0       |
| 0   | `kit/audio/mixer/family.ts`              | 146   | 2       | 0       |
| 0   | `kit/audio/mixer/mood.ts`                | 24    | 2       | 1       |
| 0   | `kit/audio/synth/morse.ts`               | 86    | 3       | 0       |
| 0   | `kit/audio/synth/rise.ts`                | 67    | 2       | 0       |
| 0   | `kit/audio/synth/train-sound.ts`         | 241   | 2       | 0       |
| 0   | `kit/audio/synth/warp.ts`                | 363 ⚑ | 2       | 0       |
| 1   | `kit/audio/beds/beds.ts`                 | 81    | 2       | 1       |
| 1   | `kit/audio/beds/jukebox.ts`              | 186   | 3       | 4       |
| 1   | `kit/audio/effects/effects-arcade.ts`    | 111   | 1       | 1       |
| 1   | `kit/audio/effects/effects-explosion.ts` | 116   | 1       | 1       |
| 1   | `kit/audio/synth/groove.ts`              | 409 ⚑ | 6       | 4       |
| 1   | `kit/audio/synth/primitives.ts`          | 261   | 3       | 1       |
| 2   | `kit/audio/effects/effects-interface.ts` | 270   | 1       | 1       |
| 2   | `kit/audio/effects/effects-world.ts`     | 317 ⚑ | 1       | 2       |
| 2   | `kit/audio/mixer/mixer.ts`               | 209   | 1       | 2       |
| 2   | `kit/audio/synth/band.ts`                | 453 ⚑ | 1       | 2       |
| 3   | `kit/audio/effects/effects.ts`           | 26    | 1       | 6       |
| 4   | `kit/audio/synth/synth.ts`               | 527 ⚑ | 1       | 13      |
| 5   | `kit/audio/engine.ts`                    | 376 ⚑ | 1       | 9       |
| 6   | `kit/audio/index.ts`                     | 16    | 9       | 13      |

## Known tangles

- **Cycle inside this tier:** `kit/audio/synth/groove.ts` ↔ `kit/audio/beds/jukebox.ts`. Break it first: decide which side owns the shared thing.

## What the review looks for

Rules from `AGENTS.md` and `docs/CODEQUALITY.md`, applied to each file in turn:

- One owner for each thing that has stages: a `core/machine` machine of `XState` classes, not flags and timers.
- A class takes one `private readonly props: ClassProps`; no closure props, no function returning an object of functions; a service is a member of an object passed in.
- Reaches other objects only through a narrow typed surface, never the whole parent; changes go over the buses.
- Teardown through `DisposableManager`; no ambient reads (`matchMedia`, `Date.now`, `Math.random`); rules pure and seeded.
- A kind is a class that knows what it does, never a string another file switches on.
- Constants that must agree by hand across files; duplicated logic; dead code; a file over 300 lines and why.
- **Does it import only what is below it?** A file that needs something from a later tier is a leak: move the thing down or cut the import.

## For the 1:1

Each is a decision for the owner before any code moves; record it under its file.

1. For each ⚑ file: split, keep, or leave for a later tier?
2. For each tangle above: which side owns the shared thing?
3. Anything this tier forces on the tiers above it (a rename, a new contract).

## Tasks

- [ ] **Walk the collection** with the owner, level by level, lowest first; record each decision under "For the 1:1".
- [ ] **Fix what was decided**, one file at a time, with its test (a new rule gets its test with it).
- [ ] **Break each tangle** listed above, or record why it stays.
- [ ] **Docs:** update the `docs/features/` doc of each unit touched and the diagram it draws.
- [ ] **Hand over:** write the Review below; say what was not done.

## Verify

- `pnpm vitest --run src/lib/kit/audio`, `pnpm depcruise`, `pnpm check`, then `pnpm verify`.

## Review

Empty until the plan is `reviewing`.
