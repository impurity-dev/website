# Plan

A first-person adventure, played by typing, through a city that is also a distributed system.
The résumé is inside it and never locked.

[Documents](README.md) · [Design](DESIGN.md) · [How plans work](plan/README.md)

**One file per feature in [`plan/`](plan/), each with a state:** todo, inprogress, reviewing, done.
The board below is generated from the files' front matter (`pnpm plans`); never edit it by hand.
Order within a state is alphabetical; a plan's `needs` says what it waits for.

## Do next

1. **Claude:** take the lowest-numbered plan in the **Queue** below that is not blocked, and move it
   to `inprogress` in the same change that starts it. The owner can renumber at any time.
2. **Owner:** read each `reviewing` plan's Review and accept it or ask for changes.

## Board

<!-- prettier-ignore-start -->
<!-- board:start -->

### Queue: what is next (6)

| # | Plan | State | Blocked by |
| - | ---- | ----- | ---------- |
| 5 | [Rule gaps](plan/05-rule-gaps.md) | To do | - |
| 6 | [Docs and tooling hygiene](plan/06-docs-hygiene.md) | To do | - |
| 8 | [Loading](plan/08-loading.md) | To do | - |
| 9 | [Review of the scripts](plan/09-scripts-review.md) | To do | - |
| 11 | [Typed ids for the constant tables](plan/11-typed-ids.md) | To do | - |
| 12 | [Dependency injection sweep](plan/12-di-sweep.md) | In progress | - |

### To do (5)

| # | Plan | Tasks | Blocked by | Summary |
| - | ---- | ----- | ---------- | ------- |
| 5 | [Rule gaps](plan/05-rule-gaps.md) | 0/6 | - | Bring the code in line with CODEQUALITY.md: hand teardown, factories of functions, loose flags, casts and dead exports. |
| 6 | [Docs and tooling hygiene](plan/06-docs-hygiene.md) | 0/6 | - | Fix dead plan links, drop unused scripts and generated bulk, and give the big untested files a test. |
| 8 | [Loading](plan/08-loading.md) | 0/5 | - | One top-level loading state that loads the app's assets at the start; a `Loadable` interface for what a component must still wait on; a rescan for other shared interfaces. |
| 9 | [Review of the scripts](plan/09-scripts-review.md) | 0/6 | - | Review the four scripts that remain for purpose, use, tests, failure behaviour and docs; fix or drop what does not hold. |
| 11 | [Typed ids for the constant tables](plan/11-typed-ids.md) | 0/9 | - | Type the ids that feed the constant tables (deed verbs, speakers, cabinets, stands, ways, apps) so the 57 remaining Record<string, X> become Record<Union, X> and a typo fails the build. |

### In progress (1)

| # | Plan | Tasks | Blocked by | Summary |
| - | ---- | ----- | ---------- | ------- |
| 12 | [Dependency injection sweep](plan/12-di-sweep.md) | 12/12 | - | Inject what classes build for themselves (hubs, directors, factories, sims, shader library), grow Scope with lifetimes, override and cycle checks, and guard it in ESLint and `app/services.test.ts`. |

### Reviewing (0)

Nothing.

### Done (0)

Nothing.

<!-- board:end -->
<!-- prettier-ignore-end -->

## Rules

1. **Done** means shown: a test, and for anything visible, captures at 1600x900 and 390x780. Docs
   updated with it. Planted bugs run in GitHub Actions, not locally.
2. Nothing is dropped, replaced or postponed without asking the owner first.
3. Reports say done, not done or changed. Never claim heard or felt what was only measured or
   seen in a still.
4. Content is never locked: `skip`, `ghost`, `blackout`, `/resume`, and `cd` once the opening is
   over (during it `/home/tyler` is `Permission denied`; owner, 2026-12-05).
5. Claims about the owner come only from `src/lib/content/`.
6. Update the plan's state and tasks at each stop, before ending a turn.
