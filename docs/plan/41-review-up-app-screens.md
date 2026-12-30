---
status: todo
priority: 41
summary: Review bottom-up 26 of 26, app: screens and the entry; 23 files, 2557 lines.
needs: [review-up-app-host-game]
---

# Review bottom-up 26 of 26: app: screens and the entry

## Goal

The terminal, chooser and every screen; the app’s entry.

Owner, 2026-12-28: review bottom up, and start to untangle this: collections of files from the simplest components to the most complex, so each is untangled before what stands on it. The earlier top-down reviews (the god objects: StreetSet, Chase, WorldHost) come last, once everything they stand on has been walked.

This tier is **23 files, 2557 lines, 1 over 300 lines (⚑)**. It may import only earlier tiers (`app/audio`, `app/game`, `app/stage`, `content`, `core/lifecycle`, `core/machine`, `core/runtime`, `kit/audio`, `kit/hexfield`, `kit/identity`, `kit/menu`, `kit/rewards`, `kit/shell`, `kit/watcher`, `player/wrist`, `sims/system`, `sims/topology`, `visit/blackout`, `visit/city`, `visit/story`). Nothing is changed until the owner has decided each point in "For the 1:1".

## Spec

The collection to review is the table below.

Walk it in the order below: **Lv** is the file's depth among this tier's own imports (0 imports nothing here; a higher level stands on lower ones). **Used by** counts every file in `src/lib` that imports it, **Imports** what it imports. A file with a high Used by is the costly one to change; read it with its co-located `*.test.ts` and `_stories/`.

| Lv  | File                                               | Lines | Used by | Imports |
| --- | -------------------------------------------------- | ----- | ------- | ------- |
| 0   | `app/index.ts`                                     | 57    | 1       | 19      |
| 0   | `app/screens/chooser/arrival.ts`                   | 76    | 1       | 2       |
| 0   | `app/screens/chooser/art/HackArt.svelte`           | 137   | 1       | 0       |
| 0   | `app/screens/chooser/art/NeonText.svelte`          | 101   | 1       | 0       |
| 0   | `app/screens/chooser/art/ResumeArt.svelte`         | 66    | 1       | 0       |
| 0   | `app/screens/chooser/art/SoonArt.svelte`           | 130   | 1       | 0       |
| 0   | `app/screens/chooser/cards.ts`                     | 87    | 3       | 0       |
| 0   | `app/screens/chooser/CardWarnings.svelte`          | 79    | 1       | 0       |
| 0   | `app/screens/chooser/chooser-registry.ts`          | 33    | 1       | 0       |
| 0   | `app/screens/chooser/ChooserCard.svelte`           | 282   | 1       | 1       |
| 0   | `app/screens/chooser/departure.ts`                 | 74    | 1       | 2       |
| 0   | `app/screens/chooser/gpu/gpu-check.ts`             | 29    | 1       | 1       |
| 0   | `app/screens/chooser/gpu/gpu.ts`                   | 23    | 1       | 0       |
| 0   | `app/screens/Interactive.svelte`                   | 47    | 0       | 0       |
| 0   | `app/screens/Menu.svelte`                          | 99    | 0       | 1       |
| 0   | `app/screens/Terminal.svelte`                      | 588 ⚑ | 0       | 18      |
| 1   | `app/screens/chooser/chooser-commands.ts`          | 76    | 1       | 1       |
| 1   | `app/screens/chooser/dissolve/dissolve.ts`         | 93    | 2       | 1       |
| 2   | `app/screens/chooser/choice.ts`                    | 37    | 1       | 1       |
| 2   | `app/screens/chooser/ChooserTerminal.svelte`       | 90    | 1       | 4       |
| 2   | `app/screens/chooser/dissolve/dissolve-painter.ts` | 76    | 1       | 1       |
| 3   | `app/screens/chooser/dissolve/Dissolve.svelte`     | 48    | 1       | 2       |
| 4   | `app/screens/Chooser.svelte`                       | 229   | 0       | 16      |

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
- [ ] **Docs:** update the `docs/features/` doc of each unit touched and the diagram it draws.
- [ ] **Hand over:** write the Review below; say what was not done.

## Verify

- `pnpm vitest --run src/lib/app src/lib/app/screens`, `pnpm depcruise`, `pnpm check`, then `pnpm verify`.

## Review

Empty until the plan is `reviewing`.
