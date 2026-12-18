---
status: reviewing
priority: 4
summary: Split Synth, shell-fs, Story, CityRealm, StreetSet and the arcade interior into collaborators along named seams.
needs: [game-loop]
feature: features/architecture-review.md
---

# Split the god classes

## Goal

Owner, 2026-12-17: classes with one job each, so the code scales. These files each mix many jobs
([evidence](../features/architecture-review.md#god-classes)). One class at a time, behind its
existing tests; behaviour does not change.

## Spec

| Order | Class (lines)                                | Cut                                                                                                                                                                                                         | Safety net                                |
| ----- | -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| 1     | `kit/shell/shell-fs.ts` (831)                | `shell-nav.ts` (cd ls cat tree find grep), `shell-proc.ts` (ps pstree top kill\*), `shell-misc.ts` (man history open sudo)                                                                                  | `shell-fs.test.ts`                        |
| 2     | `kit/audio/synth.ts` (1604)                  | `play` switch at `:683` to an `EFFECTS` table, one file per `EFFECT_FAMILY`; node helpers (`tone`, `burst`, `laser`) to `primitives.ts`                                                                     | `synth.test.ts`, `audio.test.ts`          |
| 3     | `visit/story/story.ts` (1474)                | tables (`:40-340`) to `lines.ts`; `chase`, `strike`, `quickTick`, `resolve` to `chase.ts`; tips to `tips.ts`; the `story` singleton is already a scope token                                                | `story.test.ts`, `fight.test.ts`          |
| 4     | `visit/city/metropolis/metropolis.ts` (1497) | `atmosphere.ts` (fog, lanterns, searchlights), `watch.ts` (eye, lid), `cityrig.ts` (poses), `markers.ts` (sights, pick)                                                                                     | `metropolis.test.ts`, `towns.test.ts`     |
| 5     | `visit/street/street-set.ts` (1400)          | `ways/ride.ts` (ride and bridge staging), `fx/fight-fx.ts`, `signage/lamps.ts` (the street's groups, plan 09)                                                                                               | `set.test.ts`                             |
| 6     | `visit/arcade/room/interior.ts` (941)        | `interior-structure.ts`, `interior-cabinets.ts`, `interior-props.ts`, `interior-people.ts` in `room/` (`structure.ts` and the `cabinets/` group exist, plan 09); **first** a block-count test (it has none) | `arcade-set.test.ts`, `clearance.test.ts` |
| 7     | `app/world/host.ts` (1081)                   | `intro.ts`, `parallax.ts`; the trip (`jump`) was already `warp.ts`, so no `jump.ts`                                                                                                                         | `entry.test.ts`                           |

- Each part is a class holding its own `DisposableManager`; the parent registers it
  (`docs/CODEQUALITY.md`). Parts talk by the buses or constructor arguments, never by reaching
  into the parent's private fields.
- Each folder keeps exporting only through `index.ts`, `ui.ts`, `world.ts`; no new cross-chapter import.
- Cut the Svelte giants (`resume/ResumePage.svelte` 1032, `app/world/Visor.svelte` 746,
  `sims/viz/PipelineView.svelte` 750) into components last, only after a capture at both sizes
  shows no visual change. `ResumePage` must still work without JavaScript.
- Not built: no new behaviour, no renamed public API without a reason in the commit.

## Tasks

- [x] Rows 1 to 7 above, one task each: split, tests unchanged and green, `pnpm check`, then tick.
- [x] Svelte components cut, with captures before and after (delete the captures).
- [x] Update the feature docs each split touches (`docs/features/sound-and-mood.md`, `city.md`,
      `shell.md`, `app.md`).

## Verify

- `pnpm vitest --run <folder>` after each row, `pnpm check`; `pnpm verify` at the end.
- Row 4 and 7: play the city at 1600x900 and 390x780; row 2: by ear, the effects are as before.

## Review

Done 2026-12-18 and `pnpm verify` passes (2737 unit, 2876 integration, 33 e2e). Behaviour is meant to be unchanged; the big classes are now smaller ones that each do one thing.

**What changed**

| Was                                                | Now                                                                                                                  |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `shell-fs.ts` 831 lines                            | `shell-nav`, `shell-proc`, `shell-misc` (and `shell-man`, `shell-context`); `shell-fs` puts them together (47 lines) |
| `synth.ts` 1604                                    | 538: sounds are a table in six `effects-*.ts` files, written in `primitives.ts`                                      |
| `story.ts` 1493                                    | 861: `chase.ts` (the chase and the fall), `tips.ts`, `lines.ts`                                                      |
| `metropolis.ts` 1676                               | 1409: `atmosphere`, `watch`, `cityrig`, `markers`, `construction`, `near`                                            |
| `street-set.ts` 1407                               | 1274: `fx/fight-fx`, `signage/lamps`, `ways/ride`                                                                    |
| `interior.ts` 941                                  | four `interior-*` files; `interior.test.ts` pins the cube count of each piece                                        |
| `host.ts`                                          | `intro.ts`, `parallax.ts` (trips were already `warp.ts`, so there is no `jump.ts`)                                   |
| `ResumePage` 1034, `Visor` 748, `PipelineView` 770 | ten `Resume*` parts and `resume.css`; five `Visor*` parts; four `Pipeline*` parts and `pipeline-state.ts`            |

**To judge**

- The Svelte cuts were checked by comparing every element's computed style and box before and after, at 1600x900 and 390x780: the résumé page (screen and print), the visor in every state, and the pipeline panel in eight states. Nothing differed. `resume.css` is one global sheet under `.resume` (a scoped sheet cannot style the parts); its element rules skip `.sim-panel` so the live panels keep their own look.
- Row 7's `jump` getter no longer existed (it is `warp.ts`), so that part is moot, not dropped.
- Mutations: every planted bug that named a moved line now names its new file (`pnpm test:mutations` runs in CI, never locally). Some were already stale before this plan; they were left as they were.

**Not done or not run**

- Row 2 was not checked by ear, and the city and the opening were not played by hand at both sizes: only the e2e jump specs ran them.
- `pnpm test:mutations` and `pnpm e2e:full` are CI's.
