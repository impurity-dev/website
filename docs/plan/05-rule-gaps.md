---
status: todo
priority: 5
summary: Bring the code in line with CODEQUALITY.md: hand teardown, factories of functions, loose flags, casts and dead exports.
feature: features/architecture-review.md
---

# Rule gaps

## Goal

Owner, 2026-12-17: the written rules (`docs/CODEQUALITY.md`, `AGENTS.md`) should hold in the code.
The review found a short list of real breaks and a large pile of dead exports
([evidence](../features/architecture-review.md#rule-gaps)).

## Spec

- **Teardown:** `engine/stage/stage.ts:140` (`release`, `disposeEngineOnce` by hand) and
  `visit/city/places/place-realm.ts:568` (`hunt.dispose()`, `fight.dispose()` by hand): register
  each with the class's `DisposableManager` where it is made.
- **Factory of functions:** `kit/audio/synth.ts:670` returns `{ stop }`: a small `Voice` class.
  `engine/shaders/Shaders.exhibits.ts:71` is a story fixture: leave it, note why.
- **Loose flags:** judge each as local state or a machine: `app/sound.ts:156` `hushed`,
  `app/screens/chooser/arrival.ts:77` `gone`, `gpu-check.ts:28,34`, `kit/shell/shell-fs.ts:330`
  `asRoot`, `visit/city/metropolis/terrain.ts:85` `moved`. A flag that has stages becomes a
  `core/state-machine.ts` machine and a diagram in `docs/machines/`; a plain local stays and the
  decision goes in this file.
- **Casts:** `app/world/cues.ts:23`, `app/admin/live.ts:17,19`, `core/state-machine.ts:187,202`: narrow
  with a type guard or a generic; keep one only with a comment saying why.
- **Dead exports:** 724 of 2712 exports are used by no other production file, 74 by nothing. Delete
  the 74; for the rest, un-export what only its own file or a test uses (a test imports the module,
  or the code is tested through its caller). Worst files first: `engine/scene/sdf.ts`,
  `visit/street/alive.ts`, `ways/train.ts`, `visit/city/metropolis/pods.ts`, `visit/street/fx/fall.ts`.
- **Guard:** a lint (`knip` already fails an export nothing imports) that a new export nothing imports fails (an
  allow-list for `index.ts` doors).
- Not built: nothing is deleted that a story or e2e spec uses; check `*.stories.svelte` and `e2e/`
  before removing.

## Tasks

- [ ] Teardown (2 places) with the existing tests; a leak test for each class.
- [ ] `Voice` class for `synth.ts:670`.
- [ ] Each flag judged and recorded; machines drawn for the ones that earn it.
- [ ] Casts narrowed.
- [ ] The 74 unused deleted; then dead exports file by file, `pnpm check` after each folder.
- [ ] The guard (`knip` config for the `index.ts` doors), and a test that fails without it.

## Verify

- `pnpm vitest --run`, `pnpm check`, `pnpm lint`, `pnpm verify`; `pnpm build-storybook` still builds.

## Review

Filled in when the work reaches `reviewing`.
