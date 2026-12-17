---
status: todo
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

| Helper                                        | Copies now                                                                                                                                                                                                         | Home                                          |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------- |
| `ok`, `fail`, `flags` (shell command results) | `kit/shell/commands.ts:43`, `kit/shell/shell-fs.ts:96,100`, `resume/pipeline-commands.ts:23`, `resume/platform-commands.ts:7`, `resume/resume-commands.ts:35`                                                      | `kit/shell/result.ts`, exported by `index.ts` |
| `clamp01`, `smoothstep`, `smooth`, `ease`     | `engine/cameras/director.ts:6`, `engine/viewmodel/acts.ts:75`, `legs.ts:121`, `visit/street/plunge.ts:62`, `engine/scene/transition.ts:156`, `engine/effects/turn.ts:27`, `kit/watcher/flight.ts:85`               | `engine/shared/ease.ts`                       |
| `wrap`                                        | `kit/audio/groove.ts:150`, `kit/audio/theme.ts:29`                                                                                                                                                                 | `engine/shared/ease.ts`                       |
| `rng(seed * 1e9 + n)`                         | `visit/city/realm/rampart.ts:209,236,280,336`, `engine/voxels/facade.ts:129,391`                                                                                                                                   | `seedOf(entity, salt)` beside `rng`           |
| reduced-motion `matchMedia`                   | 9 in TypeScript (`app/director.ts:93`, `app/world/entry.ts:73`, `arrival.ts:70`, `departure.ts:38`, `metropolis.ts:1018,1248`, `arcade-set.ts:106`, `street/set.ts:318`, `later/safehouse.ts:34`) and 11 in Svelte | `core/motion.ts`: `prefersLessMotion()`       |

- Check the layer rules first (`architecture.test.ts`): `kit` and `visit` may import `engine/shared`
  only through its `index.ts`; `resume` may import `kit/shell`.
- `kit/face/sprites.ts:30` (`hash`) and `kit/face/gaze.ts:16` (`seeded`) fold into `rng` **only if**
  no baked sequence changes; otherwise leave them and say why in the file.
- Not built: no change to what any helper returns.

## Tasks

- [ ] `kit/shell/result.ts` with `ok`, `fail`, `flags`; the five files import it. Test: the
      existing shell and resume command tests pass unchanged.
- [ ] `engine/shared/ease.ts` and a test of each function at 0, 0.5 and 1; replace every copy.
- [ ] `seedOf` and its test; replace the six call sites; `rampart` and `facade` tests unchanged.
- [ ] `core/motion.ts` with a test (matchMedia absent, true, false); replace the TypeScript copies,
      then the Svelte ones.
- [ ] Decide `hash` and `seeded` (see Spec) and record it here.

## Verify

- `pnpm vitest --run src/lib/kit src/lib/resume src/lib/engine`, then `pnpm check`.
- `pnpm verify` once, at the end.
- Planted bug in `scripts/mutations.mjs`: `smoothstep` returns `x` unclamped (CI only).

## Review

Filled in when the work reaches `reviewing`.
