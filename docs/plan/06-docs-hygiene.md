---
status: todo
priority: 6
summary: Fix dead plan links, drop unused scripts and generated bulk, and give the big untested files a test.
feature: features/architecture-review.md
---

# Docs and tooling hygiene

## Goal

Owner, 2026-12-17: the docs and tooling should tell the truth now that the old plans are gone, and
the biggest untested files should have a safety net before they are split
([evidence](../features/architecture-review.md#tests-docs-tooling)).

## Spec

- **Dead links:** `docs/features/watcher.md:4` and `docs/features/sound-and-mood.md:77` link
  deleted plans (18-blackout, 19-story-reveal); `docs/features/city.md:3,104` name `voxel-wards` and
  `ward-views`; `docs/machines/city.md:163` says "plan 12"; `docs/README.md:6` describes `plan/` as
  holding a file per feature. Say what exists now; say the plan is the board `docs/PLAN.md`.
- **Scripts:** `scripts/audition-page.js` and `scripts/capture-wards.mjs` are referenced nowhere:
  delete them (check `git log` for why first; ask the owner if either is a tool they run by hand).
  `.claude/worktrees/journey-quick-time/` is local stale state, outside the repo: tell the owner.
- **Dependencies:** `vitest-browser-svelte` has no import; check `vite.config.ts` browser project
  before removing it.
- **Generated stories:** `visit/city/metropolis/Structures.stories.svelte` is 544 KB (places' 264 KB) and
  embeds shader source that goes stale. Find how they are generated; generate at build, or document
  the command that refreshes them in `docs/features/storybook.md`.
- **Tests first, for plan `split-god-classes`:** `visit/arcade/room/interior.ts` (block counts per
  builder), and a smoke test for the largest untested files in `visit/street` (29 files without a
  sibling test), `visit/city/metropolis` (21) and `visit/arcade` (16): list them by size and cover the
  top ten with a short unit test each (every test must assert, about 2 s at most).
- **Guard:** a check that every relative link in `docs/**/*.md` resolves (extend `scripts/plans.mjs`
  or `architecture.test.ts`), so a deleted plan cannot leave one behind again.
- Not built: no new docs beyond fixing these.

## Tasks

- [ ] The six dead references fixed.
- [ ] Two scripts removed (or kept, with the owner's word and a line in `docs/features/e2e.md` or `README`).
- [ ] `vitest-browser-svelte` decided.
- [ ] Stories generation understood and documented or changed.
- [ ] `interior.ts` test, then ten more tests chosen by size.
- [ ] The link check, passing, and in `pnpm test`.

## Verify

- `pnpm plans:check`, `pnpm lint`, `pnpm vitest --run`, `pnpm verify`; `pnpm build-storybook`.

## Review

Filled in when the work reaches `reviewing`.
