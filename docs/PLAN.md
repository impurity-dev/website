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

### Queue: what is next (8)

| # | Plan | State | Blocked by |
| - | ---- | ----- | ---------- |
| 2 | [Game loop and realm registry](plan/02-game-loop.md) | To do | - |
| 3 | [Composition root, scopes and lifecycle](plan/03-composition-root.md) | To do | [game-loop](plan/02-game-loop.md) |
| 4 | [Split the god classes](plan/04-split-god-classes.md) | To do | [game-loop](plan/02-game-loop.md) |
| 5 | [Rule gaps](plan/05-rule-gaps.md) | To do | - |
| 6 | [Docs and tooling hygiene](plan/06-docs-hygiene.md) | To do | - |
| 7 | [Constructor props](plan/07-constructor-props.md) | To do | - |
| 8 | [Loading](plan/08-loading.md) | To do | [constructor-props](plan/07-constructor-props.md) |
| 9 | [Validation and property tests](plan/09-validation.md) | Reviewing | - |

### To do (7)

| # | Plan | Tasks | Blocked by | Summary |
| - | ---- | ----- | ---------- | ------- |
| 2 | [Game loop and realm registry](plan/02-game-loop.md) | 0/7 | - | One tick contract and ordered system list for the frame, and a realm registry in place of the hand-written list. |
| 3 | [Composition root, scopes and lifecycle](plan/03-composition-root.md) | 0/9 | [game-loop](plan/02-game-loop.md) | Scoped container and lifecycle helpers (`own`, optional decorators) in core; build the module singletons once in a composition root so a test or a second world gets its own. |
| 4 | [Split the god classes](plan/04-split-god-classes.md) | 0/3 | [game-loop](plan/02-game-loop.md) | Split Synth, shell-fs, Story, CityRealm, StreetSet and the arcade interior into collaborators along named seams. |
| 5 | [Rule gaps](plan/05-rule-gaps.md) | 0/6 | - | Bring the code in line with CODEQUALITY.md: hand teardown, factories of functions, loose flags, casts and dead exports. |
| 6 | [Docs and tooling hygiene](plan/06-docs-hygiene.md) | 0/6 | - | Fix dead plan links, drop unused scripts and generated bulk, and give the big untested files a test. |
| 7 | [Constructor props](plan/07-constructor-props.md) | 0/3 | - | Every constructor takes one `private readonly props: ClassProps`; ambient reads come in through services. |
| 8 | [Loading](plan/08-loading.md) | 0/5 | [constructor-props](plan/07-constructor-props.md) | One top-level loading state that loads the app's assets at the start; a `Loadable` interface for what a component must still wait on; a rescan for other shared interfaces. |

### In progress (0)

Nothing.

### Reviewing (1)

| # | Plan | Tasks | Blocked by | Summary |
| - | ---- | ----- | ---------- | ------- |
| 9 | [Validation and property tests](plan/09-validation.md) | 17/17 | - | Property tests (fast-check) for the pure rules, plus dead-code, content, size, visual, motion, link and dependency checks. |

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
