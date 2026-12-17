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

### Queue: what is next (9)

| # | Plan | State | Blocked by |
| - | ---- | ----- | ---------- |
| 3 | [Composition root, scopes and lifecycle](plan/03-composition-root.md) | To do | - |
| 4 | [Split the god classes](plan/04-split-god-classes.md) | To do | - |
| 5 | [Rule gaps](plan/05-rule-gaps.md) | To do | - |
| 6 | [Docs and tooling hygiene](plan/06-docs-hygiene.md) | To do | - |
| 7 | [Constructor props](plan/07-constructor-props.md) | In progress | - |
| 8 | [Loading](plan/08-loading.md) | To do | [constructor-props](plan/07-constructor-props.md) |
| 9 | [Review of the scripts](plan/09-scripts-review.md) | To do | - |
| 10 | [Fewer string-keyed maps](plan/10-typed-maps.md) | To do | [split-god-classes](plan/04-split-god-classes.md) |
| 11 | [No eslint disables](plan/11-no-lint-disables.md) | To do | - |

### To do (8)

| # | Plan | Tasks | Blocked by | Summary |
| - | ---- | ----- | ---------- | ------- |
| 3 | [Composition root, scopes and lifecycle](plan/03-composition-root.md) | 0/14 | - | Scoped container and lifecycle helpers (`own`, optional decorators) in core; build the module singletons once in a composition root so a test or a second world gets its own; classes take proper game-development names. |
| 4 | [Split the god classes](plan/04-split-god-classes.md) | 0/3 | - | Split Synth, shell-fs, Story, CityRealm, StreetSet and the arcade interior into collaborators along named seams. |
| 5 | [Rule gaps](plan/05-rule-gaps.md) | 0/6 | - | Bring the code in line with CODEQUALITY.md: hand teardown, factories of functions, loose flags, casts and dead exports. |
| 6 | [Docs and tooling hygiene](plan/06-docs-hygiene.md) | 0/6 | - | Fix dead plan links, drop unused scripts and generated bulk, and give the big untested files a test. |
| 8 | [Loading](plan/08-loading.md) | 0/5 | [constructor-props](plan/07-constructor-props.md) | One top-level loading state that loads the app's assets at the start; a `Loadable` interface for what a component must still wait on; a rescan for other shared interfaces. |
| 9 | [Review of the scripts](plan/09-scripts-review.md) | 0/8 | - | Review all eleven scripts for purpose, use, tests, failure behaviour and docs; fix or drop what does not hold. |
| 10 | [Fewer string-keyed maps](plan/10-typed-maps.md) | 0/9 | [split-god-classes](plan/04-split-god-classes.md) | Replace loose Map<string, X> and Record<string, X> tables with small classes that say what they hold, and stop exposing raw maps. |
| 11 | [No eslint disables](plan/11-no-lint-disables.md) | 0/7 | - | Remove all 13 eslint-disable comments by fixing what each one hides, and forbid new ones. |

### In progress (1)

| # | Plan | Tasks | Blocked by | Summary |
| - | ---- | ----- | ---------- | ------- |
| 7 | [Constructor props](plan/07-constructor-props.md) | 3/4 | - | Every constructor takes one `private readonly props: ClassProps`; ambient reads come in through services. |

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
