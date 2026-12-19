---
status: todo
priority: 13
summary: Give the rule files that have no sibling test a short test each, biggest first, folder by folder, and raise the coverage floors as it lands.
needs: []
feature: features/testing.md
---

# Missing tests

## Goal

Owner, 2026-12-18: a ticket for the tests that are missing. Plan 06 covered the top ten
untested files of `visit/street` and `visit/arcade`; most of the repo still has none. A file with
rules in it and no `*.test.ts` beside it is a file a change can break unseen.

## Spec

Files with no sibling test (`x.ts` with no `x.test.ts`; `index.ts`, `*.exhibits*`, `*.d.ts`,
stories left out), counted on 2026-12-18:

| Folder    | Untested / all | Folder   | Untested / all |
| --------- | -------------- | -------- | -------------- |
| `core`    | 9 / 27         | `sims`   | 38 / 54        |
| `content` | 2 / 6          | `visit`  | 105 / 194      |
| `engine`  | 22 / 68        | `app`    | 17 / 52        |
| `kit`     | 68 / 111       | `resume` | 4 / 7          |

- **Rules, not 3D.** Cover files that hold rules, tables, maths or state: a function of its inputs.
  A file that only builds cubes or Babylon meshes (`*-set.ts`, structures) is already walked by
  `exhibits.test.ts`; list it under "covered by exhibits" in the Review, do not write a test for it.
- **One short test per file**, beside it, `x.test.ts`: every test asserts, about 2 s at most; a
  sweep is tagged `integration()` (`#lib/_test/integration`). Assert a rule (a range, an order, a
  seed gives the same result, a table's ids are unique), not a copy of the table.
- **Order:** the folders low in the layout first (`core`, `content`, `engine`, `kit`, `sims`), then
  `visit` and `app`; inside a folder, biggest file first (`wc -c`). Find them with:

    ```sh
    find src/lib/<folder> -name '*.ts' ! -name '*.test.ts' ! -name 'index.ts' ! -name '*.exhibits*' ! -name '*.d.ts' |
      while read f; do [ -e "${f%.ts}.test.ts" ] || echo "$(wc -c <$f) $f"; done | sort -rn
    ```

- **A bug a test finds is fixed** in this plan, or listed in the Review if the fix needs a decision.
- **Floors only go up:** after each folder, `pnpm test:coverage`, and raise the thresholds in
  `vite.config.ts` to what it now reaches (rounded down).
- Not built: no snapshot tests of 3D; no test that only checks a file imports; no change to the code
  under test except to fix a bug a test found.

## Tasks

- [ ] `core`, `content`: every rule file tested.
- [ ] `engine`: rule files tested (cameras, scene maths, voxel data); shaders and meshes left to the exhibits.
- [ ] `kit`: biggest rule files first, down to a file that is only a re-export.
- [ ] `sims`: each sim's rules (the distributed-system pieces of `sims/system`, `topology`, `viz`).
- [ ] `visit`: `story`, `city`, `blackout`, `breakin`, `later`, then the rest of `street`, `arcade`.
- [ ] `app` and `resume`.
- [ ] Coverage floors raised in `vite.config.ts` after each folder; the final numbers in `docs/features/testing.md`.

## Verify

- `pnpm vitest --run <folder>` while editing; `pnpm test:coverage`; `pnpm verify`.
- The `find` above lists only files that are exhibits-covered or have no rules, each named in the Review.

## Review

Filled in when the work reaches `reviewing`.
