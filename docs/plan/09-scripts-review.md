---
status: todo
priority: 9
summary: Review the four scripts that remain for purpose, use, tests, failure behaviour and docs; fix or drop what does not hold.
feature: features/testing.md
---

# Review of the scripts

## Goal

Owner, 2026-12-18: seven of the eleven scripts were deleted (`mutate.mjs` and `mutations.mjs` for
StrykerJS, and the one-off `extract-resume.mjs`, `subset-jp.mjs`, `render-audio.mjs`,
`audition-page.js`, `capture-wards.mjs`). Four remain, each used by CI or the hooks. This plan
checks that each earns its place and is written down.

## Spec

| Script            | Lines | Called by                                 | First question                                                            |
| ----------------- | ----- | ----------------------------------------- | ------------------------------------------------------------------------- |
| `plans.mjs`       | 287   | `pnpm plans`, `plans:check`, `plans.test` | Tested only through the board; are renumbering and link mending covered?  |
| `check-build.mjs` | 67    | `pnpm check:build`, CI `build`            | Budget numbers (200 KB) by hand: where do they come from, who moves them? |
| `check-links.mjs` | 47    | `pnpm check:links`, CI                    | Always exits 0 by design: is a warning ever read?                         |
| `slow-tests.mjs`  | 26    | `pnpm check:slow`, CI `unit`              | Limit 2.5 s here, "about 2 s" in AGENTS.md: which is the rule?            |

Each script gets the same checks, written as one row of a table in `testing.md`:

1. **Purpose** in one line, and the command that runs it (a `package.json` script).
2. **Who runs it**: CI job, pre-commit, `verify`, or by hand; and how often.
3. **Failure**: non-zero exit with a message that says what to do; no silent pass, no stack only.
4. **Inputs missing** (a build, a report): checked up front, with the fix.
5. **Read-only on the working tree** unless its job is to write (then only the files it names).
6. **Test**: a unit test of its logic (parse, compare, renumber), not of its I/O; every test asserts.
7. **Lint**: `eslint` and `prettier` cover `scripts/`, `knip` knows the entry points.

Findings that are bugs get fixed in this plan; findings that need a decision are listed in the
Review for the owner, with a recommendation each.

- **Not built:** no new scripts, no change to what CI runs.

## Tasks

- [ ] Callers of each script re-grepped (`package.json`, `.github/workflows/`, `.husky`, docs, tests, `AGENTS.md`).
- [ ] The checks run for each script; a row per script in `docs/features/testing.md`.
- [ ] `plans.mjs`: unit tests for renumbering and link mending (a temp directory, not the real `docs/`).
- [ ] Each script fails with a clear message when its input is missing.
- [ ] `slow-tests.mjs` limit and the "about 2 s" rule in AGENTS.md agree: one number, in one place.
- [ ] The decisions list for the owner.

## Verify

- `pnpm vitest --run src/lib/plans.test.ts`, `pnpm lint`, `pnpm plans:check`.
- Each script run once as CI runs it (`pnpm build` then `pnpm check:build` and `pnpm check:links`; `pnpm plans:check`; `pnpm check:slow` on a vitest json report).
- `pnpm verify`.

## Review

Filled in when the work reaches `reviewing`.
