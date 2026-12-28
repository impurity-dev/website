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

### Queue: what is next (11)

| # | Plan | State | Blocked by |
| - | ---- | ----- | ---------- |
| 08 | [The train](plan/08-the-train.md) | To do | - |
| 09 | [The shutter, the ground and the fall](plan/09-shutter-and-fall.md) | To do | - |
| 10 | [The noodle stall, earlier on the street](plan/10-noodles-earlier.md) | To do | - |
| 11 | [Audit the chase: camera, visor, cursor](plan/11-chase-audit.md) | To do | - |
| 13 | [Review: `visit/street/street-set.ts` (StreetSet)](plan/13-review-street-set.md) | To do | - |
| 14 | [Review: `visit/street/street-people.ts` (StreetPeople)](plan/14-review-street-people.md) | To do | [review-street-set](plan/13-review-street-set.md) |
| 15 | [Review: `visit/story/chase/story-chase.ts` (Chase) and `chase-fight.ts`](plan/15-review-story-chase.md) | To do | - |
| 16 | [Review: the kill pipeline (`shot.ts`, `chase-fight.ts`, `fx/fight-fx.ts`, `plunge/pack.ts`, `plunge/lunges.ts`)](plan/16-review-kill-pipeline.md) | To do | [review-story-chase](plan/15-review-story-chase.md) |
| 17 | [Review: `player/feet/character-controller.ts` and the head (`head/parallax.ts`, `head/easing.ts`, `head/head-look.ts`)](plan/17-review-head-owners.md) | To do | [review-kill-pipeline](plan/16-review-kill-pipeline.md) |
| 18 | [Review: `app/host/host.ts` (WorldHost) and `app/host/frame-systems.ts` (FrameSystems)](plan/18-review-host-frame-systems.md) | To do | [review-head-owners](plan/17-review-head-owners.md) |
| 19 | [Review: closure props in `street-parts.ts`, `story-chase.ts`, `host.ts`, `frame-systems.ts`, `player.ts`, `parallax.ts`](plan/19-review-closure-props.md) | To do | [review-head-owners](plan/17-review-head-owners.md) |

### To do (11)

| # | Plan | Tasks | Blocked by | Summary |
| - | ---- | ----- | ---------- | ------- |
| 08 | [The train](plan/08-the-train.md) | 0/8 | - | The train stays flat as you land and run, the glass roof breaks, and the car slides back as a treadmill until you leap off. |
| 09 | [The shutter, the ground and the fall](plan/09-shutter-and-fall.md) | 0/5 | - | The shutter, the shaking ground, and the cinematic fall to the portal with hops, misses and the maw. |
| 10 | [The noodle stall, earlier on the street](plan/10-noodles-earlier.md) | 0/5 | - | Move the noodle stall earlier on the street (it sits at 61–70, pinned by the chase), so the first walk is not "nothing, then everything, then nothing, then the arcade". |
| 11 | [Audit the chase: camera, visor, cursor](plan/11-chase-audit.md) | 0/7 | - | Audit the whole chase for camera work, visor and cursor motion: a headless sweep of every leg and fight, a trace to switch on in the browser, and every finding fixed. |
| 13 | [Review: `visit/street/street-set.ts` (StreetSet)](plan/13-review-street-set.md) | 0/5 | - | Review StreetSet, the 700-line god object that owns the city's clocks, lights, crew and mouth bursts, and give each clock an owner. |
| 14 | [Review: `visit/street/street-people.ts` (StreetPeople)](plan/14-review-street-people.md) | 0/5 | [review-street-set](plan/13-review-street-set.md) | Review StreetPeople, which is half of StreetSet in a second file and reaches into it 65 times. |
| 15 | [Review: `visit/story/chase/story-chase.ts` (Chase) and `chase-fight.ts`](plan/15-review-story-chase.md) | 0/6 | - | Review story-chase.ts, 642 lines that still switch on a fight's kind in ten places and hold the shot, the hurls and the pacing. |
| 16 | [Review: the kill pipeline (`shot.ts`, `chase-fight.ts`, `fx/fight-fx.ts`, `plunge/pack.ts`, `plunge/lunges.ts`)](plan/16-review-kill-pipeline.md) | 0/6 | [review-story-chase](plan/15-review-story-chase.md) | Review the kill: four objects each keep their own clock for one kill, held together by timers. |
| 17 | [Review: `player/feet/character-controller.ts` and the head (`head/parallax.ts`, `head/easing.ts`, `head/head-look.ts`)](plan/17-review-head-owners.md) | 0/6 | [review-kill-pipeline](plan/16-review-kill-pipeline.md) | Review who owns the head's turn: the controller, Parallax, Follow, Gaze and HeadLook all move it. |
| 18 | [Review: `app/host/host.ts` (WorldHost) and `app/host/frame-systems.ts` (FrameSystems)](plan/18-review-host-frame-systems.md) | 0/5 | [review-head-owners](plan/17-review-head-owners.md) | Review WorldHost and FrameSystems: a 668-line host and a 475-line frame loop that reach into each other 90 times. |
| 19 | [Review: closure props in `street-parts.ts`, `story-chase.ts`, `host.ts`, `frame-systems.ts`, `player.ts`, `parallax.ts`](plan/19-review-closure-props.md) | 0/3 | [review-head-owners](plan/17-review-head-owners.md) | Review the closure props across the chase: about 89 callbacks passed where an object with members should be. |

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
