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

### Queue: what is next (7)

| # | Plan | State | Blocked by |
| - | ---- | ----- | ---------- |
| 03 | [The first walk: two alleys and a figure](plan/03-first-walk-alleys.md) | In progress | - |
| 04 | [One kill word and the shot](plan/04-one-kill-and-shot.md) | To do | - |
| 05 | [The runs: hurled things, intersections, a steady camera](plan/05-run-and-hurl.md) | To do | [one-kill-and-shot](plan/04-one-kill-and-shot.md) |
| 06 | [The mouth pursues](plan/06-mouth-pursuit.md) | To do | [run-and-hurl](plan/05-run-and-hurl.md) |
| 07 | [The alley and the climb](plan/07-alley-and-climb.md) | To do | [mouth-pursuit](plan/06-mouth-pursuit.md) |
| 08 | [The train](plan/08-the-train.md) | To do | [run-and-hurl](plan/05-run-and-hurl.md) |
| 09 | [The shutter, the ground and the fall](plan/09-shutter-and-fall.md) | To do | [run-and-hurl](plan/05-run-and-hurl.md) |

### To do (6)

| # | Plan | Tasks | Blocked by | Summary |
| - | ---- | ----- | ---------- | ------- |
| 04 | [One kill word and the shot](plan/04-one-kill-and-shot.md) | 0/8 | - | One kill word, and the attack as a cinematic machine: charge at the centre of the screen, shoot, dissolve into the beam colour, recoil, recharge. |
| 05 | [The runs: hurled things, intersections, a steady camera](plan/05-run-and-hurl.md) | 0/9 | [one-kill-and-shot](plan/04-one-kill-and-shot.md) | Rebuild the run after the arcade as seven runs and seven intersections with hurled things to dodge by typing, a steadier camera, and every run brought to the reference feel. |
| 06 | [The mouth pursues](plan/06-mouth-pursuit.md) | 0/4 | [run-and-hurl](plan/05-run-and-hurl.md) | The mouth over the arcade gnashes after you the whole way, blowing things up and eating them, with a cinematic look-back at its tentacles. |
| 07 | [The alley and the climb](plan/07-alley-and-climb.md) | 0/5 | [mouth-pursuit](plan/06-mouth-pursuit.md) | Make the chase alley darker, wider and richer, climb a fire-escape ladder then stairs to the roof, and keep everything still until the second roof. |
| 08 | [The train](plan/08-the-train.md) | 0/7 | [run-and-hurl](plan/05-run-and-hurl.md) | The train stays flat as you land and run, the glass roof breaks, and the car slides back as a treadmill until you leap off. |
| 09 | [The shutter, the ground and the fall](plan/09-shutter-and-fall.md) | 0/4 | [run-and-hurl](plan/05-run-and-hurl.md) | The shutter, the shaking ground, and the cinematic fall to the portal with hops, misses and the maw. |

### In progress (1)

| # | Plan | Tasks | Blocked by | Summary |
| - | ---- | ----- | ---------- | ------- |
| 03 | [The first walk: two alleys and a figure](plan/03-first-walk-alleys.md) | 9/10 | - | Arcade people who now and then look at you with yellow eyes and glitch back (WINSLOW calls it a bug); two new alleys on the street's first walk, before the arcade: a lamp that flickers, a figure with yellow eyes that is never named, and a WINSLOW decoy; nothing locks. |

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
