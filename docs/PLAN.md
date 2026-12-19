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

### Queue: what is next (3)

| # | Plan | State | Blocked by |
| - | ---- | ----- | ---------- |
| 8 | [Loading](plan/08-loading.md) | Reviewing | - |
| 11 | [Typed ids for the constant tables](plan/11-typed-ids.md) | To do | - |
| 13 | [Missing tests](plan/13-missing-tests.md) | To do | - |

### To do (2)

| # | Plan | Tasks | Blocked by | Summary |
| - | ---- | ----- | ---------- | ------- |
| 11 | [Typed ids for the constant tables](plan/11-typed-ids.md) | 0/9 | - | Type the ids that feed the constant tables (deed verbs, speakers, cabinets, stands, ways, apps) so the 57 remaining Record<string, X> become Record<Union, X> and a typo fails the build. |
| 13 | [Missing tests](plan/13-missing-tests.md) | 0/7 | - | Give the rule files that have no sibling test a short test each, biggest first, folder by folder, and raise the coverage floors as it lands. |

### In progress (0)

Nothing.

### Reviewing (1)

| # | Plan | Tasks | Blocked by | Summary |
| - | ---- | ----- | ---------- | ------- |
| 8 | [Loading](plan/08-loading.md) | 6/6 | - | Loading is part of the state machine - a state's own `needs` machine, `Loadable`s as machines, values handed on as typed props; a rescan for other shared interfaces. |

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
