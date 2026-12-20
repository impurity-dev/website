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

### Queue: what is next (2)

| # | Plan | State | Blocked by |
| - | ---- | ----- | ---------- |
| 2 | [Layout: a `src/lib` a stranger can navigate](plan/02-layout.md) | To do | - |
| 3 | [Remove `Make`: inject what a test must fake, `new` the rest](plan/03-remove-make.md) | To do | - |

### To do (2)

| # | Plan | Tasks | Blocked by | Summary |
| - | ---- | ----- | ---------- | ------- |
| 2 | [Layout: a `src/lib` a stranger can navigate](plan/02-layout.md) | 0/12 | - | Make src/lib readable at a glance - sub-folders by role inside every big unit, one meaning per folder name, no loose files in app/core, tests and stories beside code in a fixed place. |
| 3 | [Remove `Make`: inject what a test must fake, `new` the rest](plan/03-remove-make.md) | 0/8 | - | Remove `Make` (`core/make.ts`, `MAKE`, every `make?: Make` prop and `this.make(X, …)` call); a collaborator a test must fake is injected through the constructor, any other is made with `new` where it is used. |

### In progress (0)

Nothing.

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
