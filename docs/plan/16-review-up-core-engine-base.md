---
status: todo
priority: 16
summary: Review bottom-up 1 of 26, core, content and the engine’s foundations; 80 files, 5182 lines.
---

# Review bottom-up 1 of 26: core, content and the engine’s foundations

## Goal

The state machine, lifecycle, data and buses, the résumé content, and the engine’s math, cameras, shaders, perf and effects: everything else stands on these.

Owner, 2026-12-28: review bottom up, and start to untangle this: collections of files from the simplest components to the most complex, so each is untangled before what stands on it. The earlier top-down reviews (the god objects: StreetSet, Chase, WorldHost) come last, once everything they stand on has been walked.

This tier is **80 files, 5182 lines, 1 over 300 lines (⚑)**. It may import only earlier tiers (nothing below it). Nothing is changed until the owner has decided each point in "For the 1:1".

## Spec

The collection to review is the table below.

Walk it in the order below: **Lv** is the file's depth among this tier's own imports (0 imports nothing here; a higher level stands on lower ones). **Used by** counts every file in `src/lib` that imports it, **Imports** what it imports. A file with a high Used by is the costly one to change; read it with its co-located `*.test.ts` and `_stories/`.

| Lv  | File                                        | Lines | Used by | Imports |
| --- | ------------------------------------------- | ----- | ------- | ------- |
| 0   | `content/attacks.ts`                        | 6     | 0       | 0       |
| 0   | `content/awards.json`                       | 2     | 1       | 0       |
| 0   | `content/beats.ts`                          | 42    | 0       | 0       |
| 0   | `content/certifications.json`               | 5     | 1       | 0       |
| 0   | `content/contact.json`                      | 8     | 1       | 0       |
| 0   | `content/distributed.json`                  | 38    | 1       | 0       |
| 0   | `content/education.json`                    | 14    | 1       | 0       |
| 0   | `content/experience.json`                   | 58    | 1       | 0       |
| 0   | `content/expertise.json`                    | 45    | 1       | 0       |
| 0   | `content/glyphs.ts`                         | 73    | 2       | 0       |
| 0   | `content/leaks.ts`                          | 10    | 0       | 0       |
| 0   | `content/metrics.json`                      | 11    | 1       | 0       |
| 0   | `content/profile.json`                      | 8     | 1       | 0       |
| 0   | `content/projects.json`                     | 27    | 1       | 0       |
| 0   | `content/publications.json`                 | 9     | 1       | 0       |
| 0   | `content/schema.ts`                         | 135   | 1       | 0       |
| 0   | `content/skills.json`                       | 100   | 1       | 0       |
| 0   | `content/speakers.ts`                       | 9     | 0       | 0       |
| 0   | `core/data/cell-grid.ts`                    | 101   | 4       | 0       |
| 0   | `core/data/repository.ts`                   | 49    | 4       | 0       |
| 0   | `core/data/rng.ts`                          | 22    | 46      | 0       |
| 0   | `core/data/table.ts`                        | 13    | 7       | 0       |
| 0   | `core/data/tally.ts`                        | 75    | 16      | 0       |
| 0   | `core/data/time.ts`                         | 17    | 8       | 0       |
| 0   | `core/lifecycle/disposable.ts`              | 13    | 1       | 0       |
| 0   | `core/lifecycle/memo.ts`                    | 26    | 2       | 0       |
| 0   | `core/lifecycle/props.ts`                   | 12    | 6       | 0       |
| 0   | `core/lifecycle/registry.ts`                | 78    | 35      | 0       |
| 0   | `core/lifecycle/scope-context.ts`           | 6     | 9       | 0       |
| 0   | `core/lifecycle/scope.ts`                   | 107   | 28      | 0       |
| 0   | `core/machine/state-machine.ts`             | 356 ⚑ | 55      | 0       |
| 0   | `core/messaging/channels.ts`                | 16    | 0       | 0       |
| 0   | `core/messaging/describe.ts`                | 17    | 2       | 0       |
| 0   | `core/runtime/admin.ts`                     | 6     | 1       | 0       |
| 0   | `core/runtime/e2e.ts`                       | 7     | 0       | 0       |
| 0   | `core/runtime/logging.ts`                   | 17    | 6       | 0       |
| 0   | `core/runtime/settings-context.ts`          | 6     | 0       | 0       |
| 0   | `core/runtime/browser-context.ts`           | 6     | 9       | 0       |
| 0   | `engine/cameras/gesture-name.ts`            | 20    | 1       | 0       |
| 0   | `engine/cameras/way.ts`                     | 59    | 2       | 0       |
| 0   | `engine/effects/beam-colour.ts`             | 13    | 4       | 0       |
| 0   | `engine/effects/build.ts`                   | 85    | 9       | 0       |
| 0   | `engine/effects/light/ignite.ts`            | 41    | 2       | 0       |
| 0   | `engine/effects/light/lamps.ts`             | 19    | 4       | 0       |
| 0   | `engine/effects/light/spotlights.ts`        | 24    | 3       | 0       |
| 0   | `engine/math/ease.ts`                       | 15    | 12      | 0       |
| 0   | `engine/math/math.ts`                       | 91    | 5       | 0       |
| 0   | `engine/math/noise.ts`                      | 51    | 0       | 0       |
| 0   | `engine/math/vec3.ts`                       | 18    | 0       | 0       |
| 0   | `engine/messages.ts`                        | 37    | 0       | 0       |
| 0   | `engine/perf/rolling.ts`                    | 47    | 1       | 0       |
| 0   | `engine/shaders/compose.ts`                 | 31    | 1       | 0       |
| 1   | `content/resume.ts`                         | 161   | 12      | 14      |
| 1   | `core/data/storage.ts`                      | 13    | 1       | 1       |
| 1   | `core/lifecycle/lifecycle.ts`               | 54    | 54      | 1       |
| 1   | `core/machine/loadable-state.ts`            | 81    | 1       | 1       |
| 1   | `core/machine/loadable.ts`                  | 93    | 6       | 1       |
| 1   | `core/machine/tickable.ts`                  | 88    | 2       | 1       |
| 1   | `core/messaging/bus.ts`                     | 37    | 1       | 2       |
| 1   | `core/messaging/command-bus.ts`             | 46    | 1       | 2       |
| 1   | `core/runtime/settings.ts`                  | 39    | 5       | 1       |
| 1   | `engine/cameras/director.ts`                | 75    | 2       | 1       |
| 1   | `engine/effects/light/lightning.ts`         | 45    | 1       | 1       |
| 1   | `engine/effects/turn.ts`                    | 69    | 6       | 1       |
| 1   | `engine/perf/frame-perf.ts`                 | 215   | 2       | 4       |
| 1   | `engine/shaders/library.ts`                 | 100   | 2       | 2       |
| 2   | `content/locations.ts`                      | 147   | 23      | 1       |
| 2   | `core/machine/game-loop.ts`                 | 72    | 3       | 3       |
| 2   | `core/runtime/browser-service.ts`           | 82    | 2       | 2       |
| 2   | `engine/cameras/head.ts`                    | 143   | 19      | 1       |
| 2   | `engine/effects/light/beam.ts`              | 97    | 11      | 1       |
| 2   | `engine/effects/light/neon.ts`              | 271   | 3       | 3       |
| 2   | `engine/effects/particles/debris.ts`        | 84    | 2       | 1       |
| 2   | `engine/effects/particles/glass.ts`         | 88    | 2       | 1       |
| 2   | `engine/effects/particles/steam.ts`         | 117   | 1       | 1       |
| 2   | `engine/effects/surface/holograms.ts`       | 116   | 2       | 2       |
| 2   | `engine/effects/surface/screens.ts`         | 123   | 1       | 1       |
| 2   | `engine/effects/surface/target-field.ts`    | 150   | 1       | 1       |
| 3   | `content/fs.ts`                             | 295   | 22      | 2       |
| 3   | `engine/effects/particles/shot-dissolve.ts` | 180   | 2       | 4       |

## Known tangles

- None found by the import graph (checked 2026-12-28). Read for the tangles the graph cannot see: shared mutable state, a string kind switched on elsewhere, timers that must agree by hand.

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
- [ ] **Docs:** update the `docs/features/` doc of each unit touched.
- [ ] **Hand over:** write the Review below; say what was not done.

## Verify

- `pnpm vitest --run src/lib/content src/lib/core/data src/lib/core/lifecycle src/lib/core/machine src/lib/core/messaging src/lib/core/runtime src/lib/engine/cameras src/lib/engine/effects`, `pnpm depcruise`, `pnpm check`, then `pnpm verify`.

## Review

Empty until the plan is `reviewing`.
