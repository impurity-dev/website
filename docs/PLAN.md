# Plan

A first-person adventure, played by typing, through a city that is also a distributed system.
The résumé is inside it and never locked.

[Documents](README.md) · [Design](DESIGN.md) · [How plans work](plan/README.md)

**One file per feature in [`plan/`](plan/), each with a state:** todo, inprogress, reviewing, done.
The board below is generated from the files' front matter (`pnpm plans`); never edit it by hand.
Order within a state is alphabetical; a plan's `needs` says what it waits for.

## Do next

1. **Claude:** pick the first unblocked `todo` the owner names, or the first in the list below, and
   move it to `inprogress` in the same change that starts it.
2. **Owner:** read each `reviewing` plan's Review and sign off or ask for changes.

Suggested order of the unblocked todos: [visor](plan/visor.md), [journey-quick-time](plan/journey-quick-time.md),
[ward-views](plan/ward-views.md), [arcade-darker-words](plan/arcade-darker-words.md),
[eat-drink-steam](plan/eat-drink-steam.md), [horrific-drones](plan/horrific-drones.md),
[sound-pass](plan/sound-pass.md) (then [breakin-music](plan/breakin-music.md)).

## Board

<!-- prettier-ignore-start -->
<!-- board:start -->

### To do (16)

| Plan | Tasks | Blocked by | Summary |
| ---- | ----- | ---------- | ------- |
| [FOUR NINES' darker words](plan/arcade-darker-words.md) | 0/5 | - | FOUR NINES' words turn darker, toward the chase's horror. |
| [The Blackout in the city](plan/blackout.md) | 0/9 | [non-engineer-walk](plan/non-engineer-walk.md), [places-redesign](plan/places-redesign.md) | The Blackout becomes fault scripts on the real city, in first person, ending in the tower. |
| [Drum and bass for the break-in](plan/breakin-music.md) | 0/5 | [sound-pass](plan/sound-pass.md) | The break-in plays a drum and bass, hacking track. |
| [The city's remaining signs](plan/city-signs.md) | 0/5 | - | Four more things in the city that mean something in the system: hot key, dead letters, terms and leases, leader change. |
| [Steam when you eat or drink](plan/eat-drink-steam.md) | 0/4 | - | A puff of steam when you eat or drink at the stall and the bar. |
| [Sound and spray as ground rises](plan/ground-rise-sound.md) | 0/4 | - | Sound and spray as a solved way rises out of the water. |
| [More horrific drones](plan/horrific-drones.md) | 0/5 | - | The Watcher's drones become more horrific, keeping their beams and patrols. |
| [A non-engineer's walk](plan/non-engineer-walk.md) | 0/4 | - | A non-engineer plays the journey before the Blackout is built, to find the tedious or too clever. |
| [Places redesign](plan/places-redesign.md) | 0/5 | [ward-views](plan/ward-views.md) | Each section's place matches the new look, mixing grown, corrupted and real structures, with the Watcher hunting you. |
| [Release](plan/release.md) | 0/6 | [blackout](plan/blackout.md), [story-reveal](plan/story-reveal.md), [screens-and-senses](plan/screens-and-senses.md), [resume-lab](plan/resume-lab.md), [city-signs](plan/city-signs.md) | Playtests, confirmed facts, and the owner's sign-off to publish on GitHub Pages. |
| [The résumé lab on the engine](plan/resume-lab.md) | 0/6 | - | Move the résumé lab's two simulations onto the city's engine and delete the old ones. |
| [Every screen and sense](plan/screens-and-senses.md) | 0/7 | [blackout](plan/blackout.md) | Check every scene on phones, a weak GPU, reduced motion, keyboard only, sound, and speed. |
| [Sound pass](plan/sound-pass.md) | 0/4 | - | Each part of the game gets sound that is great for its own part and emotion, in one spirit. |
| [The story's end](plan/story-reveal.md) | 0/4 | [blackout](plan/blackout.md) | The ending: the Watcher is Tyler, who hands the recruiter his résumé. |
| [Draw the told beats](plan/told-beats-drawn.md) | 0/3 | - | Draw the beats the story only tells: the safehouse sweep, the drone dive, the run's wave, dive and beam. |
| [Ward views](plan/ward-views.md) | 0/6 | - | Fix the stands and views in five wards, and frame the espresso bar's sign on a phone. |

### In progress (1)

| Plan | Tasks | Blocked by | Summary |
| ---- | ----- | ---------- | ------- |
| [Harder quick-time events on the journey](plan/journey-quick-time.md) | 4/5 | - | The journey's watched stretches come more often and give less time. |

### Reviewing (owner signs off) (4)

| Plan | Tasks | Blocked by | Summary |
| ---- | ----- | ---------- | ------- |
| [First person and the journey](plan/first-person-and-journey.md) | 2/2 | - | First person everywhere, typed steps, the visor and quick-time events on the walk; try it end to end. |
| [A new way in (break-in, scan, dive)](plan/new-way-in.md) | 2/2 | - | The break-in, scan, dive and the calm-to-angry turn that open the game. |
| [The visor](plan/visor.md) | 9/9 | - | A cooler visor with your status (signal, alias) built into its top right. |
| [Arms, the wrist deck, legs and the chase's moves](plan/wrist-deck.md) | 6/6 | - | Voxel arms, the wrist deck, legs and parkour, and seven chase legs with fights; four phases built. |

### Done (6)

| Plan | Tasks | Blocked by | Summary |
| ---- | ----- | ---------- | ------- |
| [The journey's content](plan/journey-content.md) | 2/2 | - | The journey's puzzles, rewards and crew lines, playable from the causeway to the summit. |
| [A bigger, living street](plan/living-street.md) | 5/5 | - | A longer, darker, living street: people, dogs, ads that watch you, a scary alley. |
| [Clean up the opening](plan/opening-cleanup.md) | 4/4 | - | The opening's first half tidied: one place model, one machine tree, packages by when and where. |
| [The tutorial (the opening)](plan/opening-tutorial.md) | 8/8 | - | The opening, street to harbour: FOUR NINES, the chase, the fall, the safehouse, the run. |
| [The way in by train](plan/train-arrival.md) | 6/6 | - | The way in by Tokyo commuter train through a circuit-board town to the voxel city. |
| [The city in the new voxel look](plan/voxel-wards.md) | 3/3 | - | All ten wards of the city built in the voxel look. |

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
