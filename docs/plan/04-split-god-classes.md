---
status: todo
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
| 3     | `visit/story/story.ts` (1474)                | tables (`:40-340`) to `lines.ts`; `chase`, `strike`, `quickTick`, `resolve` to `chase.ts`; tips to `tips.ts`; the `story` singleton is plan `composition-root`'s                                            | `story.test.ts`, `fight.test.ts`          |
| 4     | `visit/city/metropolis/metropolis.ts` (1497) | `atmosphere.ts` (fog, lanterns, searchlights), `watch.ts` (eye, lid), `cityrig.ts` (poses), `markers.ts` (sights, pick)                                                                                     | `metropolis.test.ts`, `towns.test.ts`     |
| 5     | `visit/street/street-set.ts` (1400)          | `ways/ride.ts` (ride and bridge staging), `fx/fight-fx.ts`, `signage/lamps.ts` (the street's groups, plan 09)                                                                                               | `set.test.ts`                             |
| 6     | `visit/arcade/room/interior.ts` (941)        | `interior-structure.ts`, `interior-cabinets.ts`, `interior-props.ts`, `interior-people.ts` in `room/` (`structure.ts` and the `cabinets/` group exist, plan 09); **first** a block-count test (it has none) | `arcade-set.test.ts`, `clearance.test.ts` |
| 7     | `app/world/host.ts` (920)                    | `intro.ts`, `jump.ts` (the ~600-line `jump` getter), `parallax.ts`                                                                                                                                          | `entry.test.ts`                           |

- Each part is a class holding its own `DisposableManager`; the parent registers it
  (`docs/CODEQUALITY.md`). Parts talk by the buses or constructor arguments, never by reaching
  into the parent's private fields.
- Each folder keeps exporting only through `index.ts`, `ui.ts`, `world.ts`; no new cross-chapter import.
- Cut the Svelte giants (`resume/ResumePage.svelte` 1032, `app/world/Visor.svelte` 746,
  `sims/viz/PipelineView.svelte` 750) into components last, only after a capture at both sizes
  shows no visual change. `ResumePage` must still work without JavaScript.
- Not built: no new behaviour, no renamed public API without a reason in the commit.

## Tasks

- [ ] Rows 1 to 7 above, one task each: split, tests unchanged and green, `pnpm check`, then tick.
- [ ] Svelte components cut, with captures before and after (delete the captures).
- [ ] Update the feature docs each split touches (`docs/features/sound-and-mood.md`, `city.md`,
      `shell.md`, `app.md`).

## Verify

- `pnpm vitest --run <folder>` after each row, `pnpm check`; `pnpm verify` at the end.
- Row 4 and 7: play the city at 1600x900 and 390x780; row 2: by ear, the effects are as before.

## Review

Filled in when the work reaches `reviewing`.
