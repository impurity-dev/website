---
status: todo
priority: 2
summary: Make src/lib readable at a glance - sub-folders by role inside every big unit, one meaning per folder name, no loose files in app/core, tests and stories beside code in a fixed place.
feature: features/app.md
---

# Layout: a `src/lib` a stranger can navigate

## Goal

Owner, 2026-12-20: the directory layout is "nearly impossible to understand" and needs a severe fix. The
layer rules (`scripts/dependency-cruiser.mjs`) are sound; the **folders inside the layers** are not. Nothing
about behaviour changes: this plan moves files and renames folders so that the path tells you what a file is.

### What is wrong (measured 2026-12-20)

| Problem                                                     | Evidence                                                                                                                                                                                                                                                                                    |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Flat dumps, rules mixed with 3D, screens, stories and tests | `visit/street` 32 source + 24 tests + 6 stories/exhibits side by side; `visit/arcade` 27; `app/world` 35; `kit/audio` 27 (+26 tests, `effects-*.ts` x5); `kit/watcher` 32; `core` 27 (machine, buses, rng, storage, scope, tally, table ... one pile); `app/` root 21 loose files.          |
| Tests double the file count                                 | About half of all files are `*.test.ts` in the same folder, so `ls` hides the code. 170 files in `visit/city`, 132 in `visit/street`.                                                                                                                                                       |
| Same name, different thing                                  | `era.ts` (`app/world`, `metropolis`), `intro.ts` (same two), `slots.ts` (`metropolis`, `places`), `holograms.ts` (`engine/effects`, `metropolis`), `skyline` (`engine/scene`, `metropolis/skyline`), `rng.ts` and `disposable.ts` (`core`, `engine/shared`), `Structures.*` in four places. |
| Layer names do not say what they hold                       | `kit` ("game parts shared by chapters") holds the audio engine, the terminal, the watcher AI, the wrist deck and the face: a grab-bag. `sims` holds two simulators and `viz`, the UI for them. `app/world` is the 3D host, yet `world.ts` means "Babylon" everywhere else.                  |
| Depth is uneven                                             | `visit/city/metropolis/wards/...` is 4 deep, `kit/atlas` is 2 files. No rule says when a folder splits.                                                                                                                                                                                     |
| Roles are by suffix, not by place                           | `*.stories.svelte`, `*.exhibits.ts`, `*.exhibits.shaders.stories.svelte`, `*-set.ts`, `*-parts.ts`, `*-machine.ts`, `*.worker.ts` all mixed with the rules they show.                                                                                                                       |

## Spec

### Principles (every folder moved is held to these)

1. **A path answers "what is it?" before the file is opened.** Inside a unit, role sub-folders, always the
   same names: `rules/` (pure, seeded: tables, math, machines), `world/` (Babylon: sets, meshes, effects),
   `ui/` (Svelte and its CSS), `sound/` if the unit has its own, `_stories/` (stories and exhibits).
   The doors stay `index.ts`, `ui.ts`, `world.ts` at the unit root and re-export from those sub-folders, so
   `import` paths outside a unit do not change.
2. **No loose pile.** A folder holds at most about 12 source files (tests and stories not counted); more
   means a sub-folder named for what the files do, not `misc`, `util`, `parts`.
3. **One meaning per name** across `src/lib`: a file name is unique unless the files are the same thing
   (`index.ts`, `messages.ts`, `ui.ts`, `world.ts`, `serve.ts`, `stages.ts`). Duplicates above are renamed
   (`metropolis/era.ts` -> `era-look.ts` if it only styles; merge if it is the same value).
4. **Tests sit in a `__tests__`-free, predictable place.** Decision A below.
5. **A folder name is a noun the owner says out loud.** Decision B below.

### Decision A: where tests and stories live (owner picks; default in bold)

| Option                                                                           | For                                                  | Against                                  |
| -------------------------------------------------------------------------------- | ---------------------------------------------------- | ---------------------------------------- |
| **1. Beside the file, but under role folders** (`rules/x.ts`, `rules/x.test.ts`) | no import churn, AGENTS.md "tests beside code" holds | still doubles `ls` in a folder           |
| 2. A `tests/` sibling per unit mirroring the tree                                | `ls` shows only code                                 | every test import changes, mirrors drift |
| 3. Hide tests in the editor, keep as now                                         | zero work                                            | fixes none of the complaint              |

Default 1 plus **stories and exhibits move to `_stories/`** inside the unit (the one place that is not code).

### Decision B: the layers (owner picks; default in bold)

The layer graph (`core -> content -> engine -> kit -> visit -> app -> routes`, `sims`, `resume`) is **kept**;
plan 01 adds `player`. Only names and homes change:

| Today                             | Default (**keep the layer, split its dump by role**)                                                                                                                                                                         | Alternative                                                                                   |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `kit/*` (16 units, no theme)      | Keep `kit`; group units in the docs and `USES` by purpose: `kit/audio`, `kit/shell`, `kit/watcher` ... stay flat units, but each gets role sub-folders.                                                                      | Rename to `parts/` with groups (`parts/sound`, `parts/ai`): a bigger churn for the same gain. |
| `sims/viz`                        | Move to `resume/viz` (it is the résumé page's UI over `sims`; only `resume` and `kit` use it - verify with `rg "sims/viz"`). `sims` is then pure simulators.                                                                 | Leave.                                                                                        |
| `app/world`                       | Rename `app/host/` (it hosts the 3D world each frame); `world.ts` keeps meaning Babylon. Plan 01 empties part of it first.                                                                                                   | Leave.                                                                                        |
| `app/` root loose files (21)      | Group: `app/game/` (game, clock, loading, jump, enter, services), `app/audio/` (sound, audio-director, atmosphere, locale), `app/stage/` (stages, stage-machine, app-machine, messages), rest by use.                        | Leave.                                                                                        |
| `core/` (27 root + `messaging/`)  | `core/machine/` (state-machine, loadable*, state), `core/lifecycle/` (lifecycle, disposable, scope*, registry, make, memo), `core/data/` (rng, table, tally, cell-grid, storage, repository, time), `core/messaging/` stays. | Leave.                                                                                        |
| `engine/shared` duplicates `core` | Merge `rng`, `disposable`: engine imports `core`. Keep only maths (`ease`, `math`, `noise`, `vec3`) as `engine/math/`.                                                                                                       | Leave.                                                                                        |

Moves of anything an owner rule names (`AGENTS.md` layout table) are mirrored there in the same change.

### The map this plan produces (shape of a big unit; `visit/street` as the example)

```mermaid
flowchart LR
  street["visit/street/"] --> idx["index.ts, ui.ts, world.ts (doors)"]
  street --> rules["rules/ layout, plunge, station, approach, holes ..."]
  street --> world3["world/ street-set, cubes (+worker), sky, doors ..."]
  street --> groups["buildings/ folk/ fx/ signage/ ways/ (already groups)"]
  street --> sounds["sound/ sounds.ts"]
  street --> st["_stories/ Street, Structures, exhibits"]
```

### What is explicitly not changed

Behaviour, layer edges, chapter `CROSSINGS`, the door rule (`index|ui|world`), import alias `#lib/...`,
file contents beyond imports and the few renames above, the `docs/` tree.

## Tasks

Do them in this order: each is one commit-sized change that leaves `pnpm check` and `pnpm test:changed`
green. Use `git mv` so history follows; fix imports with one script kept in the scratchpad (deleted after).

- [ ] 1. **Inventory and the two decisions.** Ask the owner for Decisions A and B (the defaults are
      recommended); write the answer into this file. Produce `docs/features/layout.md` (Mermaid first, under
      100 lines): the folder map, the role names, the "where does a new file go" table.
- [ ] 2. **The guard first.** `src/lib/architecture.test.ts` (or the existing architecture test): fails on
      a folder over 12 source files, on a duplicate non-role file name, and on a role folder name not in the
      allowed list. Start with the current violations listed in an allowlist that each later task shrinks to
      empty; `pnpm test` is green at every step.
- [ ] 3. **`core/`** split per Decision B (`machine`, `lifecycle`, `data`, `messaging`); merge
      `engine/shared` duplicates. Imports are `#lib/core/...`: update every importer; keep `pnpm depcruise`
      clean. Test: existing core tests move with their files.
- [ ] 4. **`app/`**: root loose files into `game/`, `audio/`, `stage/`; `world/` -> `host/` (after plan 01
      has moved the player parts, or coordinate: see Order). `app/index.ts` stays the door.
- [ ] 5. **`kit/`**: role sub-folders in `audio` (`effects-*` into `effects/`, `synth`, `mixer`, `beds` ...
      grouped), `watcher`, `shell` (commands vs views vs themes), `identity`, `face`, `rewards`,
      `hexfield`. Doors unchanged. `kit/atlas`, `kit/link`, `kit/puzzle`, `kit/stealth` (2-3 files each):
      keep, or fold into a neighbour if the owner agrees (**ask**, do not drop).
- [ ] 6. **`sims/`**: move `viz` to `resume/viz` (or leave per decision); `sims/system` root split into
      `cluster/` (raft, partition, network, group), `ops/` (alerts, audit, telemetry, vitals, workload,
      safety) and scenario files; `services/` stays.
- [ ] 7. **`visit/`**: each chapter into role folders per Principle 1: `street`, `arcade`, `story`,
      `city/{metropolis,places,hub,ambush}`, `blackout`, `breakin`, `later`. Stories and exhibits into
      `_stories/`. Rename the duplicate-named files (Principle 3).
- [ ] 8. **`resume/`**: `ui/` (Svelte), `rules/` (lab, navigate, commands), `viz/` (if moved).
- [ ] 9. **`engine/`**: `shaders/wgsl/chunks` is 108 files, mostly shaders: leave as data, but add a
      `README.md` and make sure its folder is exempt from the 12-file rule by name in the guard. Group
      `engine/effects` (15 files) by kind (`light`, `particles`, `surface`).
- [ ] 10. **Config that names paths:** `scripts/dependency-cruiser.mjs` (`units`, door rules, `USES`),
      `vite.config.ts` coverage floors and globs, `knip.jsonc`, `eslint.config.js`, `.jscpd.json`,
      `scripts/stryker.config.mjs`, `.storybook` globs, `e2e/` imports, `.claude/skills/workflow/SKILL.md`.
- [ ] 11. **Docs:** `AGENTS.md` layout section (keep under 150 lines), every `docs/features/*.md` and
      `docs/machines/*.md` file list, `docs/features/architecture-review.md` line links (regenerate or mark
      as "of the file as it was"), `docs/README.md` row for `layout.md`. `pnpm docs` link check passes.
- [ ] 12. **Empty the allowlist** from task 2, so the guard has no exceptions.

## Order and risk

- **The player layer is done** (owner, 2026-12-20): `app/world`, `engine/cameras`, `engine/viewmodel` and
  `kit/wrist` already moved into `src/lib/player/` (`docs/features/player.md`). Take the paths as they are now.
- One unit per commit; the game must `pnpm build` after each. The biggest risk is a missed non-import
  reference (globs, docs, workers `new URL(...)`, storybook, e2e): task 10 plus `pnpm verify` catch them.
- `*.worker.ts` files keep their suffix and folder-relative `new URL` paths: check each worker after a move.

## Verify

- After every task: `pnpm check`, `pnpm depcruise`, `pnpm vitest --run <folder moved>`, `pnpm test:changed`.
- The guard from task 2 is green with an empty allowlist.
- `rg "\.\./"` finds no new relative-up imports; `git diff -M --stat` shows only renames and import lines
  (reviewed with `git diff -M --find-copies-harder`: no content change besides imports).
- `pnpm verify` passes, then `pnpm build` and `pnpm preview` start and `/`, `/resume`, `/hack` load
  (captures at 1600x900 and 390x780, `--mute-audio`); then delete captures, the preview server and scratch scripts.
- By eye (owner): open `src/lib` in the editor and in each of `kit`, `visit/street`, `app`: say in one
  sentence what each folder is. If one cannot be named, the plan is not done.

## Review

Not written yet: this plan is `todo`.

## Not built

Any behaviour change; new layers (plan 01 adds `player`); renaming `docs/`; merging or deleting units
without the owner's word; moving tests out of the folder of their code (unless Decision A says so).
