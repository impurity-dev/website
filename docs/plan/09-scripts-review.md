---
status: todo
priority: 9
summary: Review all eleven scripts for purpose, use, tests, failure behaviour and docs; fix or drop what does not hold.
feature: features/testing.md
---

# Review of the scripts

## Goal

Owner, 2026-12-17: look at every file in `scripts/` and say whether it earns its place. Eleven files,
6,775 lines, 5,683 of them one data file. Some run in CI, some by hand, some nowhere
([evidence](../features/architecture-review.md#tests-docs-tooling)). The review ends with each
script kept, fixed, merged or removed, and with `docs/features/testing.md` saying which is which.

## Spec

The inventory, from reading the files and grepping for who calls them:

| Script               | Lines | Called by                                 | First question                                                                  |
| -------------------- | ----- | ----------------------------------------- | ------------------------------------------------------------------------------- |
| `mutations.mjs`      | 5683  | `mutate.mjs`, AGENTS.md                   | One file for every area: split by folder? Does a stale `find` fail loudly?      |
| `mutate.mjs`         | 81    | `pnpm test:mutations`, CI `mutations.yml` | Copies `src`, `static`, `.svelte-kit` per run: does it still stay read-only?    |
| `plans.mjs`          | 287   | `pnpm plans`, `plans:check`, `plans.test` | Tested only through the board; are renumbering and link mending covered?        |
| `check-build.mjs`    | 67    | `pnpm check:build`, CI `build`            | Budget numbers (200 KB) by hand: where do they come from, who moves them?       |
| `check-links.mjs`    | 47    | `pnpm check:links`, CI                    | Always exits 0 by design: is a warning ever read?                               |
| `slow-tests.mjs`     | 26    | `pnpm check:slow`, CI `unit`              | Limit 2.5 s here, "about 2 s" in AGENTS.md: which is the rule?                  |
| `extract-resume.mjs` | 11    | by hand, `source.test.ts`                 | Needs `pdftotext`; fails with what message if it is missing?                    |
| `subset-jp.mjs`      | 41    | by hand, `street.test.ts`                 | Needs a font file the repo lacks: is the source and licence step in the docs?   |
| `render-audio.mjs`   | 93    | by hand (`sound-and-mood.md`)             | Plays in a browser: does it still start, and is `audition-page.js` its half?    |
| `audition-page.js`   | 181   | `render-audio.mjs` only                   | Page half of the above: judge the pair together.                                |
| `capture-wards.mjs`  | 258   | AGENTS.md workflow (captures)             | Plan 06 says "referenced nowhere": that is wrong if captures use it. See below. |

**Overlap with plan 06 (do not decide here):** plan 06 deletes `audition-page.js` and
`capture-wards.mjs`. `render-audio.mjs` loads `audition-page.js`, and the AGENTS.md capture rule
describes what `capture-wards.mjs` does. Before either is deleted this plan reports who uses it;
the owner decides, and 06's task is ticked from the answer. Nothing is dropped without that word.

Each script gets the same ten checks, written as one row of a table in `testing.md`:

1. **Purpose** in one line, and the command that runs it (a `package.json` script, or `node ...`).
2. **Who runs it**: CI job, pre-commit, `verify`, or by hand; and how often.
3. **Docs**: named in `testing.md` or its own feature doc, with the same words as its header comment.
4. **Failure**: non-zero exit with a message that says what to do; no silent pass, no stack only.
5. **Inputs missing** (a build, `pdftotext`, a font, a browser): checked up front, with the fix.
6. **Read-only on the working tree** unless its job is to write (then only the files it names).
7. **Test**: a unit test of its logic (parse, compare, renumber), not of its I/O; every test asserts.
8. **Shared code**: file walking, argv, exit helpers repeated across scripts go to one
   `scripts/lib.mjs` if three or more use them; otherwise left alone.
9. **Size and shape**: `mutations.mjs` is data; check it for duplicates, entries whose tests no
   longer exist, and `find` strings that stopped matching once (a check that runs without a build).
10. **Lint**: `eslint` and `prettier` cover `scripts/` (check the ignores), `knip` knows the entry points.

Findings that are bugs get fixed in this plan; findings that need a decision (delete, merge, change
a CI job) are listed in the Review for the owner, with a recommendation each.

- A new check that every `package.json` script and every file in `scripts/` is named in
  `docs/features/testing.md` (or the doc its row points to), in `architecture.test.ts` or `plans.test.ts`,
  so a script cannot be added or orphaned without a line of words.
- **Not built:** no new scripts, no change to what CI runs, no change to which bugs are planted.
  `pnpm test:mutations` is never run locally (owner, 2026-12-07); the stale-`find` check reads files only.

## Tasks

- [ ] Inventory confirmed: each script's callers re-grepped (`package.json`, `.github/workflows/`, docs, tests, `AGENTS.md`).
- [ ] The ten checks run for each script; a row per script in `docs/features/testing.md`.
- [ ] `mutations.mjs`: duplicates, dead test paths and stale `find` strings reported by a read-only check; any found are fixed.
- [ ] `plans.mjs`: unit tests for renumbering and link mending (a temp directory, not the real `docs/`).
- [ ] Each script fails with a clear message when its input is missing.
- [ ] `slow-tests.mjs` limit and the "about 2 s" rule in AGENTS.md agree: one number, in one place.
- [ ] The "every script is documented" check, passing, in `pnpm test`.
- [ ] The decisions list for the owner: plan 06's two scripts first, then anything else found.

## Verify

- `pnpm vitest --run src/lib/plans.test.ts src/lib/architecture.test.ts`, `pnpm lint`, `pnpm plans:check`.
- Each script run once as CI runs it (`pnpm build` then `pnpm check:build` and `pnpm check:links`; `pnpm plans:check`; `pnpm check:slow` on a vitest json report), except `test:mutations`.
- `pnpm verify`.
- Planted bug (CI only): a script header names a command that does not exist.

## Review

Filled in when the work reaches `reviewing`.
