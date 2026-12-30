---
status: todo
priority: 22
summary: Review bottom-up 7 of 26, kit: shell and face; 38 files, 3719 lines.
needs: [review-up-kit-leaves]
---

# Review bottom-up 7 of 26: kit: shell and face

## Goal

The terminal’s shell (commands, themes, views) and the face.

Owner, 2026-12-28: review bottom up, and start to untangle this: collections of files from the simplest components to the most complex, so each is untangled before what stands on it. The earlier top-down reviews (the god objects: StreetSet, Chase, WorldHost) come last, once everything they stand on has been walked.

This tier is **38 files, 3719 lines, 2 over 300 lines (⚑)**. It may import only earlier tiers (`content`, `core/data`, `core/lifecycle`, `core/machine`, `kit/identity`, `kit/link`). Nothing is changed until the owner has decided each point in "For the 1:1".

## Spec

The collection to review is the table below.

Walk it in the order below: **Lv** is the file's depth among this tier's own imports (0 imports nothing here; a higher level stands on lower ones). **Used by** counts every file in `src/lib` that imports it, **Imports** what it imports. A file with a high Used by is the costly one to change; read it with its co-located `*.test.ts` and `_stories/`.

| Lv  | File                                   | Lines | Used by | Imports |
| --- | -------------------------------------- | ----- | ------- | ------- |
| 0   | `kit/face/characters.ts`               | 100   | 2       | 0       |
| 0   | `kit/face/expression.ts`               | 84    | 3       | 1       |
| 0   | `kit/face/face-speakers.ts`            | 20    | 1       | 0       |
| 0   | `kit/face/gaze.ts`                     | 77    | 3       | 1       |
| 0   | `kit/face/sprites/pixels.ts`           | 131   | 4       | 1       |
| 0   | `kit/shell/aim.ts`                     | 28    | 1       | 2       |
| 0   | `kit/shell/commands/confirm.ts`        | 36    | 1       | 0       |
| 0   | `kit/shell/commands/sudo.ts`           | 46    | 4       | 0       |
| 0   | `kit/shell/facing.ts`                  | 56    | 1       | 2       |
| 0   | `kit/shell/fps.ts`                     | 37    | 1       | 0       |
| 0   | `kit/shell/hints.ts`                   | 69    | 1       | 0       |
| 0   | `kit/shell/links.ts`                   | 11    | 2       | 0       |
| 0   | `kit/shell/messages.ts`                | 22    | 0       | 0       |
| 0   | `kit/shell/result.ts`                  | 10    | 5       | 0       |
| 0   | `kit/shell/session.ts`                 | 61    | 1       | 0       |
| 0   | `kit/shell/shell-context.ts`           | 144   | 3       | 1       |
| 0   | `kit/shell/shell-offers.ts`            | 32    | 2       | 0       |
| 0   | `kit/shell/themes/themes.ts`           | 79    | 4       | 0       |
| 0   | `kit/shell/ui/log-view.ts`             | 168   | 2       | 1       |
| 0   | `kit/shell/ui/TerminalOffers.svelte`   | 136   | 1       | 0       |
| 1   | `kit/face/index.ts`                    | 10    | 7       | 4       |
| 1   | `kit/face/sprites/sprite-kit.ts`       | 47    | 2       | 1       |
| 1   | `kit/face/ui/Face.svelte`              | 140   | 1       | 3       |
| 1   | `kit/shell/commands/shell-man.ts`      | 129   | 1       | 1       |
| 1   | `kit/shell/commands/shell-nav.ts`      | 182   | 1       | 4       |
| 1   | `kit/shell/commands/shell-proc.ts`     | 187   | 1       | 4       |
| 1   | `kit/shell/themes/palette.ts`          | 34    | 1       | 1       |
| 1   | `kit/shell/themes/theme-repository.ts` | 15    | 1       | 3       |
| 1   | `kit/shell/ui/TerminalView.svelte`     | 502 ⚑ | 1       | 5       |
| 2   | `kit/face/sprites/sprite-creatures.ts` | 184   | 1       | 2       |
| 2   | `kit/shell/commands/shell-misc.ts`     | 81    | 1       | 3       |
| 2   | `kit/shell/ui.ts`                      | 3     | 3       | 1       |
| 3   | `kit/face/sprites/sprites.ts`          | 455 ⚑ | 1       | 5       |
| 3   | `kit/shell/commands/shell-fs.ts`       | 40    | 2       | 4       |
| 4   | `kit/face/ui/Avatar.svelte`            | 73    | 1       | 4       |
| 4   | `kit/shell/commands/commands.ts`       | 267   | 1       | 6       |
| 5   | `kit/face/ui.ts`                       | 4     | 2       | 2       |
| 5   | `kit/shell/index.ts`                   | 19    | 13      | 16      |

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

- `pnpm vitest --run src/lib/kit/face src/lib/kit/shell`, `pnpm depcruise`, `pnpm check`, then `pnpm verify`.

## Review

Empty until the plan is `reviewing`.
