---
status: todo
priority: 23
summary: Review bottom-up 8 of 26, resume (viz, rules, ui); 36 files, 3835 lines.
needs: [review-up-kit-shell-face]
---

# Review bottom-up 8 of 26: resume (viz, rules, ui)

## Goal

The plain résumé page, its terminal and the pipeline and platform views; it never imports engine or visit.

Owner, 2026-12-28: review bottom up, and start to untangle this: collections of files from the simplest components to the most complex, so each is untangled before what stands on it. The earlier top-down reviews (the god objects: StreetSet, Chase, WorldHost) come last, once everything they stand on has been walked.

This tier is **36 files, 3835 lines, 3 over 300 lines (⚑)**. It may import only earlier tiers (`content`, `core/data`, `core/lifecycle`, `core/runtime`, `kit/hexfield`, `kit/link`, `kit/shell`, `sims/system`, `sims/topology`). Nothing is changed until the owner has decided each point in "For the 1:1".

## Spec

The collection to review is the table below.

Walk it in the order below: **Lv** is the file's depth among this tier's own imports (0 imports nothing here; a higher level stands on lower ones). **Used by** counts every file in `src/lib` that imports it, **Imports** what it imports. A file with a high Used by is the costly one to change; read it with its co-located `*.test.ts` and `_stories/`.

| Lv  | File                                          | Lines | Used by | Imports |
| --- | --------------------------------------------- | ----- | ------- | ------- |
| 0   | `resume/rules/navigate.ts`                    | 32    | 1       | 1       |
| 0   | `resume/rules/platform-commands.ts`           | 360 ⚑ | 1       | 3       |
| 0   | `resume/ui/ResumeContact.svelte`              | 40    | 1       | 1       |
| 0   | `resume/ui/ResumeCredentials.svelte`          | 70    | 1       | 0       |
| 0   | `resume/ui/ResumeDistributed.svelte`          | 23    | 1       | 0       |
| 0   | `resume/ui/ResumeExperience.svelte`           | 36    | 1       | 0       |
| 0   | `resume/ui/ResumeExpertise.svelte`            | 19    | 1       | 0       |
| 0   | `resume/ui/ResumeHero.svelte`                 | 40    | 1       | 1       |
| 0   | `resume/ui/ResumeNav.svelte`                  | 42    | 1       | 2       |
| 0   | `resume/ui/ResumeProjects.svelte`             | 29    | 1       | 1       |
| 0   | `resume/ui/ResumeSkills.svelte`               | 29    | 1       | 1       |
| 0   | `resume/viz/pipeline/PipelineControls.svelte` | 104   | 1       | 0       |
| 0   | `resume/viz/pipeline/PipelineHow.svelte`      | 31    | 1       | 0       |
| 0   | `resume/viz/pipeline/PipelineStage.svelte`    | 88    | 1       | 1       |
| 0   | `resume/viz/pipeline/sim-runner.ts`           | 44    | 2       | 0       |
| 0   | `resume/viz/platform/chart.ts`                | 9     | 3       | 0       |
| 0   | `resume/viz/platform/GraphView.svelte`        | 118   | 1       | 1       |
| 0   | `resume/viz/platform/platform-facts.ts`       | 146   | 4       | 3       |
| 0   | `resume/viz/platform/wires.ts`                | 103   | 4       | 1       |
| 1   | `resume/viz/pipeline/pipeline-state.ts`       | 82    | 2       | 4       |
| 1   | `resume/viz/platform/platform-layout.ts`      | 82    | 3       | 3       |
| 1   | `resume/viz/platform/platform-session.ts`     | 204   | 1       | 3       |
| 2   | `resume/viz/index.ts`                         | 8     | 3       | 5       |
| 2   | `resume/viz/platform/platform-draw.ts`        | 356 ⚑ | 3       | 4       |
| 3   | `resume/rules/lab-facts.ts`                   | 72    | 1       | 1       |
| 3   | `resume/rules/pipeline-commands.ts`           | 288   | 1       | 4       |
| 3   | `resume/viz/pipeline/PipelineReadout.svelte`  | 287   | 1       | 5       |
| 3   | `resume/viz/platform/PlatformView.svelte`     | 397 ⚑ | 1       | 8       |
| 4   | `resume/rules/lab.ts`                         | 120   | 4       | 3       |
| 4   | `resume/viz/pipeline/PipelineView.svelte`     | 166   | 1       | 11      |
| 5   | `resume/rules/resume-commands.ts`             | 106   | 1       | 3       |
| 5   | `resume/viz/ui.ts`                            | 3     | 1       | 2       |
| 6   | `resume/ui/ResumeLab.svelte`                  | 42    | 1       | 2       |
| 6   | `resume/ui/ResumeTerminal.svelte`             | 163   | 1       | 8       |
| 7   | `resume/ui/ResumePage.svelte`                 | 93    | 1       | 16      |
| 8   | `resume/ui.ts`                                | 3     | 0       | 1       |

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

- `pnpm vitest --run src/lib/resume/rules src/lib/resume/ui src/lib/resume/viz src/lib/resume`, `pnpm depcruise`, `pnpm check`, then `pnpm verify`.

## Review

Empty until the plan is `reviewing`.
