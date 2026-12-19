---
status: reviewing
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

- [x] `core`, `content`: every rule file tested.
- [x] `engine`: rule files tested (cameras, scene maths, voxel data); shaders and meshes left to the exhibits.
- [x] `kit`: biggest rule files first, down to a file that is only a re-export.
- [x] `sims`: each sim's rules (the distributed-system pieces of `sims/system`, `topology`, `viz`).
- [x] `visit`: `story`, `city`, `blackout`, `breakin`, `later`, then the rest of `street`, `arcade`.
- [x] `app` and `resume`.
- [x] Coverage floors raised in `vite.config.ts` after each folder; the final numbers in `docs/features/testing.md` (owner, 2026-12-19: 90% on all four metrics for every folder).

### Where it stands (2026-12-19)

Every rule file has a sibling test; what has none is listed in the Review. The floors are 90% on all four
metrics for every folder (owner, 2026-12-19); `app` and `resume` reach it through tests of their Svelte screens
in `happy-dom` (a new dev dependency) and of `warp`, `intro`, `parallax`, `hunt-rig`, `sound`, `game-commands`.
Found and fixed by a test: a duplicate `top` in `HARMLESS` (`visit/story/lines.ts`), and forcing the blackout stage
from the state map without its params threw (`app/stage-machine.ts`).

## Verify

- `pnpm vitest --run <folder>` while editing; `pnpm test:coverage`; `pnpm verify`.
- The `find` above lists only files that are exhibits-covered or have no rules, each named in the Review.

## Review

- **Sibling tests:** every file with rules in `core`, `content`, `engine`, `kit`, `sims`, `visit`, `app` and `resume` has an
  `x.test.ts` beside it. The builders of cubes (`street/buildings`, the wards, `arcade/room`) share one check,
  `describeCubes` (`_test/cubes.ts`): they lay cubes, each a whole one, none twice, the same each time. The
  drone flock's test is `kit/watcher/flock.test.ts` (it was `drones.test.ts`).
- **Left without a test, on purpose:** types, tokens and re-exports (`*/messages.ts`, `*/ui.ts`, `*/world.ts`,
  `app/jump.ts`, `content/beats.ts`, `content/attacks.ts`, `kit/menu/items.ts`, `kit/watcher/store.ts`,
  `core/messaging/channels.ts`, `core/*-context.ts`, `engine/voxels/block.ts`), the build flags (`core/e2e.ts`,
  `core/admin.ts`), the two workers (`*.worker.ts`), `app/world/parts.ts` (a factory the host is tested without),
  `places-fixture.ts`, and the helpers in `_test` and `_storybook`.
- **Floors:** 90% on lines, statements, functions and branches for the whole and every folder, higher where a layer reaches
  higher (the numbers are in `vite.config.ts` and `docs/features/testing.md`). Thin margins: branches of `app` (90.1%),
  `resume` (90.3%), `content` and `sims` (90.4% and 90.5%).
- **`world/host.test.ts` is a unit test now:** its tests were tagged `integration`, though each takes about 0.5 s (a host
  is built per test; the arms are faked, as they cost most of that). The file takes about 25 s in `pnpm test`.
- **Not browser-checked:** the `happy-dom` component tests run no real browser and no real WebGPU.
