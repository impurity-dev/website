---
status: todo
priority: 11
summary: Docs that are held to their own limits: an exemplar for each pattern, a size budget, no dangling references, and a pruned memory.
feature: features/testing.md
---

# Docs diet: exemplars, a budget, no dangling references

## Goal

Owner, 2026-12-29: inconsistency. What an agent reads should be short, true and point at the code to copy. Today `AGENTS.md` is at its 150-line cap (149), `docs/features/opening.md` is 559 lines against its own "aim under 100", `AGENTS.md` says "plan 07 converts the rest" when there is no plan 07, and `docs/plan/12-instancing.md` cited a `game-naming` test in `architecture.test` that exists only in `player/`. Prose that nothing checks drifts.

## Spec

- **An exemplar per pattern, in `AGENTS.md`** (a short "Copy this" table, a path and a line of why each): item and its batch (`Hologram` / `HologramBatch`, `engine/instancing/batch.ts`), a machine (`XMachine` / `XState`), a unit with its doors, a class with `props`, a Lifecycle teardown. Each exemplar has a test beside it and is named in the lint messages of `docs/plan/09-lint-the-oop-rules.md`. When an exemplar changes, the table is the first thing updated.
- **Make room**: move `AGENTS.md`'s "Docs" and plan-handling bullets into `docs/README.md` and `docs/plan/README.md` (one line each stays, pointing at them); the file stays under 150.
- **A size budget, tested** (`src/lib/docs.test.ts`, beside `layout.test.ts`): a feature doc is at most **200 lines** (owner may tighten; the stated aim is 100), `AGENTS.md` at most 150, a plan at most 500 (the existing rule). A doc over its limit is in a listed `OVER` table with its size, and the table may only shrink (the `layout.test.ts` pattern). `opening.md` is split by beat into `opening-*.md` files, one meaning each, rows in `docs/README.md`.
- **No dangling references, tested** (in `docs.test.ts` and `scripts/check-links.mjs`): every backticked path under `src/`, `docs/`, `scripts/`, `.claude/` and every `*.test.ts` named in `AGENTS.md`, `docs/**` or `.claude/**` exists; every "plan NN" names a file that is still open (finished plans are deleted, so a mention is mended or removed). Fixes now: AGENTS's "plan 07", `docs/plan/12-instancing.md`'s `game-naming` line, and any the test finds.
- **Memory** (`~/.claude/projects/.../memory/`, the owner's, outside the repo): entries that name plan numbers get the plan's file name instead (the numbers moved on 2026-12-29: `review-bottom-up`, `plans-with-file-paths`); one-off decisions already recorded in a `features/` doc are deleted from memory and their line removed from `MEMORY.md`; kept ones stay one fact each.
- **Never:** deleting a rule to meet a budget (a rule moves to a doc or becomes a check); losing the owner's dated decisions (they move with their sentence).
- **Not built:** auto-generated docs, a docs linter beyond these checks.

## Tasks

- [ ] `src/lib/docs.test.ts`: line budgets with the `OVER` table, and the reference check; run it first, put the findings in the plan's Review before editing docs.
- [ ] Fix every dangling reference it finds (AGENTS "plan 07", `docs/plan/12-instancing.md`'s `game-naming` line, others).
- [ ] Add the "Copy this" table to `AGENTS.md`, moving the docs and plan bullets out to make room (under 150 lines).
- [ ] Split `docs/features/opening.md` into `opening-*.md` by beat, each a Mermaid diagram first and under the budget; rows in `docs/README.md`; links mended (`pnpm vitest --run src/lib`, `check-links`).
- [ ] Bring the other feature docs over 200 lines (`architecture-review`, `rendering`, `app`, `city`, `sound-and-mood`, `arcade`) under it, or list them in `OVER` with the owner's word.
- [ ] Memory: fix the stale plan numbers, delete the entries a doc now holds, keep `MEMORY.md` one line per entry; say what was removed in the Review.

## Verify

- `pnpm vitest --run src/lib/docs.test.ts`, `pnpm lint` (prettier on the docs), `pnpm plans:check`, `pnpm verify`; the link check passes.
- The owner reads the new `AGENTS.md` once: nothing a mistake would follow from is gone.

## Review
