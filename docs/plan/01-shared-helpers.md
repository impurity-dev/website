---
status: reviewing
priority: 1
summary: One home for the helpers copied across files: shell results, ease and clamp, wrap, seeds, reduced motion.
feature: features/architecture-review.md
---

# Shared helpers

## Goal

Owner, 2026-12-17: clean up code quality before it grows. The review found the same small helpers
written again in many files ([evidence](../features/architecture-review.md#duplicates)). One copy
each, in the lowest layer every user may import. Behaviour does not change.

## Spec

| Helper                                        | Copies now                                                                                                                                                                                                         | Home                                                                        |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| `ok`, `fail`, `flags` (shell command results) | `kit/shell/commands.ts:43`, `kit/shell/shell-fs.ts:96,100`, `resume/pipeline-commands.ts:23`, `resume/platform-commands.ts:7`, `resume/resume-commands.ts:35`                                                      | `kit/shell/result.ts`, exported by `index.ts`                               |
| `clamp01`, `smoothstep`, `smooth`, `ease`     | `engine/cameras/director.ts:6`, `engine/viewmodel/acts.ts:75`, `legs.ts:121`, `visit/street/plunge.ts:62`, `engine/scene/transition.ts:156`, `engine/effects/turn.ts:27`, `kit/watcher/flight.ts:85`               | `engine/shared/ease.ts`                                                     |
| `wrap`                                        | `kit/audio/groove.ts:150`, `kit/audio/theme.ts:29`                                                                                                                                                                 | `engine/shared/ease.ts`                                                     |
| `rng(seed * 1e9 + n)`                         | `visit/city/realm/rampart.ts:209,236,280,336`, `engine/voxels/facade.ts:129,391`                                                                                                                                   | `seedOf(entity, salt)` beside `rng`                                         |
| reduced-motion `matchMedia`                   | 9 in TypeScript (`app/director.ts:93`, `app/world/entry.ts:73`, `arrival.ts:70`, `departure.ts:38`, `metropolis.ts:1018,1248`, `arcade-set.ts:106`, `street/set.ts:318`, `later/safehouse.ts:34`) and 11 in Svelte | `core/settings.ts`: `Settings.reducedMotion`, passed in (owner, 2026-12-17) |

- Check the layer rules first (`architecture.test.ts`): `kit` and `visit` may import `engine/shared`
  only through its `index.ts`; `resume` may import `kit/shell`.
- `kit/face/sprites.ts:30` (`hash`) and `kit/face/gaze.ts:16` (`seeded`) fold into `rng` **only if**
  no baked sequence changes; otherwise leave them and say why in the file.
- Not built: no change to what any helper returns.

## Tasks

- [x] `kit/shell/result.ts` with `ok`, `fail`, `flags`; the five files import it. Test: the
      existing shell and resume command tests pass unchanged.
- [x] `engine/shared/ease.ts` and a test of each function at 0, 0.5 and 1; replace every copy.
- [x] `seedOf` and its test; replace the six call sites; `rampart` and `facade` tests unchanged.
- [x] `core/settings.ts`: a `Settings` class (injectable media query) with a test; the director owns
      it and passes it down to the world, the chooser, the Svelte screens and `/resume`. Nothing imports
      a reader of the browser.
- [x] Decide `hash` and `seeded` (see Spec) and record it here.

## Verify

- `pnpm vitest --run src/lib/kit src/lib/resume src/lib/engine`, then `pnpm check`.
- `pnpm verify` once, at the end.
- Planted bug in `scripts/mutations.mjs`: `smoothstep` returns `x` unclamped (CI only).

## Review

- **Changed:** nothing the visitor sees. The small helpers that were copied across files (shell
  results, easing, wrap, seeds, reduced motion) now live once each; `kit/face/gaze.ts` also uses
  `rng`. `hash` in `kit/face/sprites.ts` stays: it is a stateless sine hash, not a generator.
- **Look at:** `kit/shell/result.ts`, `engine/shared/ease.ts`, `engine/shared/rng.ts` (`seedOf`),
  `core/settings.ts` (`Settings`, built in `app/index.ts` and `routes/resume/+page.svelte`). `engine/shared` has no `index.ts`; callers import the file, as they did before.
- **Not done:** the planted bug for `smoothstep` in `scripts/mutations.mjs` (below).
