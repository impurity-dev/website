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

### Queue: what is next (40)

| # | Plan | State | Blocked by |
| - | ---- | ----- | ---------- |
| 09 | [Lint the OOP rules, with a ratchet](plan/09-lint-the-oop-rules.md) | Reviewing | - |
| 10 | [Agent hooks: check as it writes, not at commit](plan/10-agent-hooks.md) | To do | - |
| 11 | [Docs diet: exemplars, a budget, no dangling references](plan/11-docs-diet.md) | To do | - |
| 12 | [Instancing: one class per thing, a batch to draw them](plan/12-instancing.md) | To do | - |
| 13 | [The shutter, the ground and the fall](plan/13-shutter-and-fall.md) | To do | - |
| 14 | [The noodle stall, earlier on the street](plan/14-noodles-earlier.md) | To do | - |
| 15 | [Audit the chase: camera, visor, cursor](plan/15-chase-audit.md) | To do | - |
| 16 | [Review bottom-up 1 of 26: core, content and the engine’s foundations](plan/16-review-up-core-engine-base.md) | To do | - |
| 17 | [Review bottom-up 2 of 26: engine voxels and scene](plan/17-review-up-engine-voxels-scene.md) | To do | [review-up-core-engine-base](plan/16-review-up-core-engine-base.md) |
| 18 | [Review bottom-up 3 of 26: environment (control, base, compound, complex)](plan/18-review-up-environment.md) | To do | [review-up-engine-voxels-scene](plan/17-review-up-engine-voxels-scene.md) |
| 19 | [Review bottom-up 4 of 26: sims: topology and the system’s first half](plan/19-review-up-sims-core.md) | To do | [review-up-environment](plan/18-review-up-environment.md) |
| 20 | [Review bottom-up 5 of 26: sims: the system’s upper half](plan/20-review-up-sims-top.md) | To do | [review-up-sims-core](plan/19-review-up-sims-core.md) |
| 21 | [Review bottom-up 6 of 26: kit: the small units](plan/21-review-up-kit-leaves.md) | To do | [review-up-sims-top](plan/20-review-up-sims-top.md) |
| 22 | [Review bottom-up 7 of 26: kit: shell and face](plan/22-review-up-kit-shell-face.md) | To do | [review-up-kit-leaves](plan/21-review-up-kit-leaves.md) |
| 23 | [Review bottom-up 8 of 26: resume (viz, rules, ui)](plan/23-review-up-resume.md) | To do | [review-up-kit-shell-face](plan/22-review-up-kit-shell-face.md) |
| 24 | [Review bottom-up 9 of 26: kit: the watcher](plan/24-review-up-kit-watcher.md) | To do | [review-up-resume](plan/23-review-up-resume.md) |
| 25 | [Review bottom-up 10 of 26: kit: audio](plan/25-review-up-kit-audio.md) | To do | [review-up-kit-watcher](plan/24-review-up-kit-watcher.md) |
| 26 | [Review bottom-up 11 of 26: player: cinema, camera, wrist and body](plan/26-review-up-player-parts.md) | To do | [review-up-kit-audio](plan/25-review-up-kit-audio.md) |
| 27 | [Review bottom-up 12 of 26: visit: breakin, later and blackout](plan/27-review-up-visit-small.md) | To do | [review-up-player-parts](plan/26-review-up-player-parts.md) |
| 28 | [Review bottom-up 13 of 26: visit: arcade](plan/28-review-up-visit-arcade.md) | To do | [review-up-visit-small](plan/27-review-up-visit-small.md) |
| 29 | [Review bottom-up 14 of 26: visit/street, part 1: its leaves (levels 0–1)](plan/29-review-up-street-1.md) | To do | [review-up-visit-arcade](plan/28-review-up-visit-arcade.md) |
| 30 | [Review bottom-up 15 of 26: visit/street, part 2 (levels 2–3)](plan/30-review-up-street-2.md) | To do | [review-up-street-1](plan/29-review-up-street-1.md) |
| 31 | [Review bottom-up 16 of 26: visit/street, part 3 (levels 4–6)](plan/31-review-up-street-3.md) | To do | [review-up-street-2](plan/30-review-up-street-2.md) |
| 32 | [Review bottom-up 17 of 26: visit/street, part 4 (levels 7–12): the owners](plan/32-review-up-street-4.md) | To do | [review-up-street-3](plan/31-review-up-street-3.md) |
| 33 | [Review bottom-up 18 of 26: visit/city, part 1 (levels 0–1)](plan/33-review-up-city-1.md) | To do | [review-up-street-4](plan/32-review-up-street-4.md) |
| 34 | [Review bottom-up 19 of 26: visit/city, part 2 (levels 2–3)](plan/34-review-up-city-2.md) | To do | [review-up-city-1](plan/33-review-up-city-1.md) |
| 35 | [Review bottom-up 20 of 26: visit/city, part 3 (levels 4–10): the owners](plan/35-review-up-city-3.md) | To do | [review-up-city-2](plan/34-review-up-city-2.md) |
| 36 | [Review bottom-up 21 of 26: visit: story](plan/36-review-up-story.md) | To do | [review-up-city-3](plan/35-review-up-city-3.md) |
| 37 | [Review bottom-up 22 of 26: player: head, feet and the Player](plan/37-review-up-player-head-feet.md) | To do | [review-up-story](plan/36-review-up-story.md) |
| 38 | [Review bottom-up 23 of 26: app: the visor, arrival and first walk](plan/38-review-up-app-visor.md) | To do | [review-up-player-head-feet](plan/37-review-up-player-head-feet.md) |
| 39 | [Review bottom-up 24 of 26: app: stage, audio and admin](plan/39-review-up-app-base.md) | To do | [review-up-app-visor](plan/38-review-up-app-visor.md) |
| 40 | [Review bottom-up 25 of 26: app: the host, frame systems and game](plan/40-review-up-app-host-game.md) | To do | [review-up-app-base](plan/39-review-up-app-base.md) |
| 41 | [Review bottom-up 26 of 26: app: screens and the entry](plan/41-review-up-app-screens.md) | To do | [review-up-app-host-game](plan/40-review-up-app-host-game.md) |
| 42 | [Review: `visit/street/street-set.ts` (StreetSet)](plan/42-review-street-set.md) | To do | [review-up-app-screens](plan/41-review-up-app-screens.md) |
| 43 | [Review: `visit/street/street-people.ts` (StreetPeople)](plan/43-review-street-people.md) | To do | [review-street-set](plan/42-review-street-set.md) |
| 44 | [Review: `visit/story/chase/story-chase.ts` (Chase) and `chase-fight.ts`](plan/44-review-story-chase.md) | To do | [review-up-app-screens](plan/41-review-up-app-screens.md) |
| 45 | [Review: the kill pipeline (`shot.ts`, `chase-fight.ts`, `fx/fight-fx.ts`, `plunge/pack.ts`, `plunge/lunges.ts`)](plan/45-review-kill-pipeline.md) | To do | [review-story-chase](plan/44-review-story-chase.md) |
| 46 | [Review: `player/feet/character-controller.ts` and the head (`head/parallax.ts`, `head/easing.ts`, `head/head-look.ts`)](plan/46-review-head-owners.md) | To do | [review-kill-pipeline](plan/45-review-kill-pipeline.md) |
| 47 | [Review: `app/host/host.ts` (WorldHost) and `app/host/frame-systems.ts` (FrameSystems)](plan/47-review-host-frame-systems.md) | To do | [review-head-owners](plan/46-review-head-owners.md) |
| 48 | [Review: closure props in `street-parts.ts`, `story-chase.ts`, `host.ts`, `frame-systems.ts`, `player.ts`, `parallax.ts`](plan/48-review-closure-props.md) | To do | [review-head-owners](plan/46-review-head-owners.md) |

### To do (39)

| # | Plan | Tasks | Blocked by | Summary |
| - | ---- | ----- | ---------- | ------- |
| 10 | [Agent hooks: check as it writes, not at commit](plan/10-agent-hooks.md) | 0/5 | - | Claude Code hooks check each edit as it is made and stop an agent from finishing while the checks fail. |
| 11 | [Docs diet: exemplars, a budget, no dangling references](plan/11-docs-diet.md) | 0/6 | - | Docs that are held to their own limits: an exemplar for each pattern, a size budget, no dangling references, and a pruned memory. |
| 12 | [Instancing: one class per thing, a batch to draw them](plan/12-instancing.md) | 0/10 | - | Every thin-instance system becomes a real class per thing, drawn by a Batch (or Pool, or Cloud); one naming schema. |
| 13 | [The shutter, the ground and the fall](plan/13-shutter-and-fall.md) | 0/5 | - | The shutter, the shaking ground, and the cinematic fall to the portal with hops, misses and the maw. |
| 14 | [The noodle stall, earlier on the street](plan/14-noodles-earlier.md) | 0/5 | - | Move the noodle stall earlier on the street (it sits at 61–70, pinned by the chase), so the first walk is not "nothing, then everything, then nothing, then the arcade". |
| 15 | [Audit the chase: camera, visor, cursor](plan/15-chase-audit.md) | 0/7 | - | Audit the whole chase for camera work, visor and cursor motion: a headless sweep of every leg and fight, a trace to switch on in the browser, and every finding fixed. |
| 16 | [Review bottom-up 1 of 26: core, content and the engine’s foundations](plan/16-review-up-core-engine-base.md) | 0/5 | - | Review bottom-up 1 of 26, core, content and the engine’s foundations; 80 files, 5182 lines. |
| 17 | [Review bottom-up 2 of 26: engine voxels and scene](plan/17-review-up-engine-voxels-scene.md) | 0/5 | [review-up-core-engine-base](plan/16-review-up-core-engine-base.md) | Review bottom-up 2 of 26, engine voxels and scene; 26 files, 4557 lines. |
| 18 | [Review bottom-up 3 of 26: environment (control, base, compound, complex)](plan/18-review-up-environment.md) | 0/5 | [review-up-engine-voxels-scene](plan/17-review-up-engine-voxels-scene.md) | Review bottom-up 3 of 26, environment (control, base, compound, complex); 38 files, 1946 lines. |
| 19 | [Review bottom-up 4 of 26: sims: topology and the system’s first half](plan/19-review-up-sims-core.md) | 0/5 | [review-up-environment](plan/18-review-up-environment.md) | Review bottom-up 4 of 26, sims: topology and the system’s first half; 34 files, 4073 lines. |
| 20 | [Review bottom-up 5 of 26: sims: the system’s upper half](plan/20-review-up-sims-top.md) | 0/5 | [review-up-sims-core](plan/19-review-up-sims-core.md) | Review bottom-up 5 of 26, sims: the system’s upper half; 14 files, 2904 lines. |
| 21 | [Review bottom-up 6 of 26: kit: the small units](plan/21-review-up-kit-leaves.md) | 0/5 | [review-up-sims-top](plan/20-review-up-sims-top.md) | Review bottom-up 6 of 26, kit: the small units; 52 files, 3756 lines. |
| 22 | [Review bottom-up 7 of 26: kit: shell and face](plan/22-review-up-kit-shell-face.md) | 0/5 | [review-up-kit-leaves](plan/21-review-up-kit-leaves.md) | Review bottom-up 7 of 26, kit: shell and face; 38 files, 3719 lines. |
| 23 | [Review bottom-up 8 of 26: resume (viz, rules, ui)](plan/23-review-up-resume.md) | 0/5 | [review-up-kit-shell-face](plan/22-review-up-kit-shell-face.md) | Review bottom-up 8 of 26, resume (viz, rules, ui); 36 files, 3835 lines. |
| 24 | [Review bottom-up 9 of 26: kit: the watcher](plan/24-review-up-kit-watcher.md) | 0/5 | [review-up-resume](plan/23-review-up-resume.md) | Review bottom-up 9 of 26, kit: the watcher; 26 files, 2671 lines. |
| 25 | [Review bottom-up 10 of 26: kit: audio](plan/25-review-up-kit-audio.md) | 0/5 | [review-up-kit-watcher](plan/24-review-up-kit-watcher.md) | Review bottom-up 10 of 26, kit: audio; 27 files, 4682 lines. |
| 26 | [Review bottom-up 11 of 26: player: cinema, camera, wrist and body](plan/26-review-up-player-parts.md) | 0/5 | [review-up-kit-audio](plan/25-review-up-kit-audio.md) | Review bottom-up 11 of 26, player: cinema, camera, wrist and body; 25 files, 3282 lines. |
| 27 | [Review bottom-up 12 of 26: visit: breakin, later and blackout](plan/27-review-up-visit-small.md) | 0/5 | [review-up-player-parts](plan/26-review-up-player-parts.md) | Review bottom-up 12 of 26, visit: breakin, later and blackout; 27 files, 3892 lines. |
| 28 | [Review bottom-up 13 of 26: visit: arcade](plan/28-review-up-visit-arcade.md) | 0/5 | [review-up-visit-small](plan/27-review-up-visit-small.md) | Review bottom-up 13 of 26, visit: arcade; 35 files, 5182 lines. |
| 29 | [Review bottom-up 14 of 26: visit/street, part 1: its leaves (levels 0–1)](plan/29-review-up-street-1.md) | 0/5 | [review-up-visit-arcade](plan/28-review-up-visit-arcade.md) | Review bottom-up 14 of 26, visit/street, part 1: its leaves (levels 0–1); 26 files, 3234 lines. |
| 30 | [Review bottom-up 15 of 26: visit/street, part 2 (levels 2–3)](plan/30-review-up-street-2.md) | 0/5 | [review-up-street-1](plan/29-review-up-street-1.md) | Review bottom-up 15 of 26, visit/street, part 2 (levels 2–3); 21 files, 4378 lines. |
| 31 | [Review bottom-up 16 of 26: visit/street, part 3 (levels 4–6)](plan/31-review-up-street-3.md) | 0/5 | [review-up-street-2](plan/30-review-up-street-2.md) | Review bottom-up 16 of 26, visit/street, part 3 (levels 4–6); 15 files, 3280 lines. |
| 32 | [Review bottom-up 17 of 26: visit/street, part 4 (levels 7–12): the owners](plan/32-review-up-street-4.md) | 0/5 | [review-up-street-3](plan/31-review-up-street-3.md) | Review bottom-up 17 of 26, visit/street, part 4 (levels 7–12): the owners; 21 files, 3665 lines. |
| 33 | [Review bottom-up 18 of 26: visit/city, part 1 (levels 0–1)](plan/33-review-up-city-1.md) | 0/5 | [review-up-street-4](plan/32-review-up-street-4.md) | Review bottom-up 18 of 26, visit/city, part 1 (levels 0–1); 36 files, 3891 lines. |
| 34 | [Review bottom-up 19 of 26: visit/city, part 2 (levels 2–3)](plan/34-review-up-city-2.md) | 0/5 | [review-up-city-1](plan/33-review-up-city-1.md) | Review bottom-up 19 of 26, visit/city, part 2 (levels 2–3); 26 files, 4389 lines. |
| 35 | [Review bottom-up 20 of 26: visit/city, part 3 (levels 4–10): the owners](plan/35-review-up-city-3.md) | 0/5 | [review-up-city-2](plan/34-review-up-city-2.md) | Review bottom-up 20 of 26, visit/city, part 3 (levels 4–10): the owners; 22 files, 4135 lines. |
| 36 | [Review bottom-up 21 of 26: visit: story](plan/36-review-up-story.md) | 0/5 | [review-up-city-3](plan/35-review-up-city-3.md) | Review bottom-up 21 of 26, visit: story; 24 files, 4544 lines. |
| 37 | [Review bottom-up 22 of 26: player: head, feet and the Player](plan/37-review-up-player-head-feet.md) | 0/5 | [review-up-story](plan/36-review-up-story.md) | Review bottom-up 22 of 26, player: head, feet and the Player; 18 files, 2121 lines. |
| 38 | [Review bottom-up 23 of 26: app: the visor, arrival and first walk](plan/38-review-up-app-visor.md) | 0/5 | [review-up-player-head-feet](plan/37-review-up-player-head-feet.md) | Review bottom-up 23 of 26, app: the visor, arrival and first walk; 22 files, 4052 lines. |
| 39 | [Review bottom-up 24 of 26: app: stage, audio and admin](plan/39-review-up-app-base.md) | 0/5 | [review-up-app-visor](plan/38-review-up-app-visor.md) | Review bottom-up 24 of 26, app: stage, audio and admin; 15 files, 2464 lines. |
| 40 | [Review bottom-up 25 of 26: app: the host, frame systems and game](plan/40-review-up-app-host-game.md) | 0/5 | [review-up-app-base](plan/39-review-up-app-base.md) | Review bottom-up 25 of 26, app: the host, frame systems and game; 23 files, 3570 lines. |
| 41 | [Review bottom-up 26 of 26: app: screens and the entry](plan/41-review-up-app-screens.md) | 0/5 | [review-up-app-host-game](plan/40-review-up-app-host-game.md) | Review bottom-up 26 of 26, app: screens and the entry; 23 files, 2557 lines. |
| 42 | [Review: `visit/street/street-set.ts` (StreetSet)](plan/42-review-street-set.md) | 0/5 | [review-up-app-screens](plan/41-review-up-app-screens.md) | Review StreetSet, the 700-line god object that owns the city's clocks, lights, crew and mouth bursts, and give each clock an owner. |
| 43 | [Review: `visit/street/street-people.ts` (StreetPeople)](plan/43-review-street-people.md) | 0/5 | [review-street-set](plan/42-review-street-set.md) | Review StreetPeople, which is half of StreetSet in a second file and reaches into it 65 times. |
| 44 | [Review: `visit/story/chase/story-chase.ts` (Chase) and `chase-fight.ts`](plan/44-review-story-chase.md) | 0/6 | [review-up-app-screens](plan/41-review-up-app-screens.md) | Review story-chase.ts, 642 lines that still switch on a fight's kind in ten places and hold the shot, the hurls and the pacing. |
| 45 | [Review: the kill pipeline (`shot.ts`, `chase-fight.ts`, `fx/fight-fx.ts`, `plunge/pack.ts`, `plunge/lunges.ts`)](plan/45-review-kill-pipeline.md) | 0/6 | [review-story-chase](plan/44-review-story-chase.md) | Review the kill: four objects each keep their own clock for one kill, held together by timers. |
| 46 | [Review: `player/feet/character-controller.ts` and the head (`head/parallax.ts`, `head/easing.ts`, `head/head-look.ts`)](plan/46-review-head-owners.md) | 0/6 | [review-kill-pipeline](plan/45-review-kill-pipeline.md) | Review who owns the head's turn: the controller, Parallax, Follow, Gaze and HeadLook all move it. |
| 47 | [Review: `app/host/host.ts` (WorldHost) and `app/host/frame-systems.ts` (FrameSystems)](plan/47-review-host-frame-systems.md) | 0/5 | [review-head-owners](plan/46-review-head-owners.md) | Review WorldHost and FrameSystems: a 668-line host and a 475-line frame loop that reach into each other 90 times. |
| 48 | [Review: closure props in `street-parts.ts`, `story-chase.ts`, `host.ts`, `frame-systems.ts`, `player.ts`, `parallax.ts`](plan/48-review-closure-props.md) | 0/3 | [review-head-owners](plan/46-review-head-owners.md) | Review the closure props across the chase: about 89 callbacks passed where an object with members should be. |

### In progress (0)

Nothing.

### Reviewing (1)

| # | Plan | Tasks | Blocked by | Summary |
| - | ---- | ----- | ---------- | ------- |
| 09 | [Lint the OOP rules, with a ratchet](plan/09-lint-the-oop-rules.md) | 6/6 | - | The OOP rules that are only "review" today become lint rules, with a ratchet so the old code is a shrinking baseline and new code fails. |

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
