---
status: inprogress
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
- [x] Unit/integration split: `integration` tag (`vite.config.ts`), 33 slow tests tagged in place,
      `pnpm test` unit only, `pnpm test:integration`, `testTimeout` 10 s, `hookTimeout` 30 s.
- [x] CI: parallel `check`, `unit`, `integration`, `e2e`, `build` jobs; `.github/actions/setup`;
      `e2e-full.yml` nightly.
- [x] Pre-commit hook lints staged files only; the whole-repo lint is CI's.
- [x] Docs: `features/e2e.md`, `features/testing.md`, `docs/README.md`, `AGENTS.md`.
- [ ] Hardening (owner, 2026-12-14: do all): page errors fail specs; axe on `/` and `/resume`; the
      no email, phone or address rule as a test (`content/leaks.ts`); `mobile` project at 390x780;
      `scripts/check-build.mjs` (no hook in the build, `/resume` size); `scripts/slow-tests.mjs` in
      the `unit` job; `smoke` project run after deploy; weekly `security.yml` and Dependabot; the
      nightly opens an issue on failure. Left out on purpose: coverage thresholds, visual
      regression, Lighthouse.
- [ ] Whole playthrough run once end to end from `/` (opening, sections, Blackout) and timed.
- [ ] `pnpm test:integration` green and its times looked at.

## Verify

- `pnpm e2e`, `pnpm e2e:full`, `pnpm test`, `pnpm test:integration`, `pnpm check`, `pnpm lint`,
  `pnpm plans:check`.
- A normal `pnpm build` has no `__experience` in `build/`.
- On GitHub: the jobs run side by side; the nightly run is green.

## Review

Filled in when reviewing.
