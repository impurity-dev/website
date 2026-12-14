---
status: done
priority: 20
summary: Playwright: jump specs through the state machine, and a full playthrough; unit/integration split.
feature: features/e2e.md
---

# Playwright

## Goal

Owner, 2026-12-14: a Playwright setup that uses our state machine to get quickly to places in the
experience, and also a full playthrough. Then: unit tests must all be short, so long ones become
integration tests under their own command, with CI optimised for it.

## Spec

See [e2e](../features/e2e.md) and [testing](../features/testing.md). Jump through
`window.__experience` in a `--mode test` build; the fast suite on every push, the playthrough nightly.
Not built: screenshots, other browsers, mobile size, walking the city's puzzle chapters.

## Tasks

- [x] `@playwright/test`, `playwright.config.ts` (`fast`, `full`), scripts `e2e`, `e2e:full`, `e2e:ui`.
- [x] `core/e2e.ts`, `.env.test`, `vite.config.ts` define, `+page.svelte` hook, `app.d.ts` types.
- [x] `e2e/fixtures.ts` and the jump specs (chooser, `/resume` without JS, address, never-lock, every admin node).
- [x] `e2e/full/playthrough.spec.ts` and `play.ts`: opening, five sections, Blackout.
- [x] Unit/integration split: `integration` tag (`vite.config.ts`), 92 tests over 1 s tagged in place,
      `pnpm test` unit only, `pnpm test:integration`, `testTimeout` 10 s, `hookTimeout` 30 s.
- [x] CI: parallel `check`, `unit`, `integration`, `e2e`, `build` jobs; `.github/actions/setup`;
      `e2e-full.yml` nightly.
- [x] Pre-commit hook lints staged files only; the whole-repo lint is CI's.
- [x] Docs: `features/e2e.md`, `features/testing.md`, `docs/README.md`, `AGENTS.md`.
- [x] Hardening (owner, 2026-12-14: do all): page errors fail specs; axe on `/` and `/resume`; the
      no email, phone or address rule as a test (`content/leaks.ts`); `mobile` project at 390x780;
      `scripts/check-build.mjs` (no hook in the build, `/resume` size); `scripts/slow-tests.mjs` in
      the `unit` job; `smoke` project run after deploy; weekly `security.yml` and Dependabot; the
      nightly opens an issue on failure. Left out on purpose: coverage thresholds, visual
      regression, Lighthouse.
- [x] Playthrough checked in two runs, not one: the opening to the harbour and the five sections
      passed in a full run, the sections and Blackout passed in a 10 minute run from the harbour. **A single run from `/`
      to the review was never completed**; the owner signed off without it (2026-12-14). Its first
      proof is the nightly `e2e-full.yml`; the test limit is 60 minutes, the Blackout's 30.
- [x] `pnpm test:integration` green (92 tests, 94 s) and its times looked at.

## Verify

- `pnpm e2e`, `pnpm e2e:full`, `pnpm test`, `pnpm test:integration`, `pnpm check`, `pnpm lint`,
  `pnpm plans:check`.
- A normal `pnpm build` has no `__experience` in `build/`.
- On GitHub: the jobs run side by side; the nightly run is green.

## Review

- **Changed:** nothing a visitor sees, except three accessibility fixes: the terminal's output and the
  partitions table can be scrolled by keyboard, and the graph's nodes are named with their visible
  text. For the maker: `pnpm test` is short (about 30 s), slow tests are tagged `integration`, and
  browser tests reach any place through the state machine.
- **Look at:** `docs/features/testing.md` (the tiers), `docs/features/e2e.md`, `e2e/fixtures.ts`
  (the jump hook), `.github/workflows/` (parallel jobs, the nightly, the deploy smoke test).
- **Not done:** one unbroken playthrough from `/` to the Blackout's review; the GitHub workflows have
  not run yet. `pnpm verify` passed (exit 0: unit 2,383, integration 92, browser 21).
- [x] Sign-off: the owner accepts (2026-12-14).
