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
2. **Owner:** read each `reviewing` plan's Review and sign off or ask for changes.

## Board

<!-- prettier-ignore-start -->
<!-- board:start -->

### Queue: what is next (17)

| # | Plan | State | Blocked by |
| - | ---- | ----- | ---------- |
| 1 | [Frame budget](plan/01-frame-budget.md) | In progress | - |
| 5 | [FOUR NINES' darker words](plan/05-arcade-darker-words.md) | In progress | - |
| 6 | [The city's remaining signs](plan/06-city-signs.md) | To do | - |
| 7 | [A non-engineer's walk](plan/07-non-engineer-walk.md) | To do | - |
| 8 | [Draw the told beats](plan/08-told-beats-drawn.md) | To do | - |
| 9 | [More horrific drones](plan/09-horrific-drones.md) | To do | - |
| 10 | [Sound pass](plan/10-sound-pass.md) | To do | - |
| 11 | [Drum and bass for the break-in](plan/11-breakin-music.md) | To do | [sound-pass](plan/10-sound-pass.md) |
| 12 | [The résumé lab on the engine](plan/12-resume-lab.md) | To do | - |
| 13 | [Journey cinematics: camera, kill animations, pacing](plan/13-journey-cinematics.md) | To do | [horrific-drones](plan/09-horrific-drones.md), [told-beats-drawn](plan/08-told-beats-drawn.md) |
| 14 | [Places redesign](plan/14-places-redesign.md) | To do | - |
| 15 | [Ward flow: travelling through a ward](plan/15-ward-flow.md) | To do | - |
| 16 | [The Blackout in the city](plan/16-blackout.md) | To do | [non-engineer-walk](plan/07-non-engineer-walk.md), [places-redesign](plan/14-places-redesign.md) |
| 17 | [The story's end](plan/17-story-reveal.md) | To do | [blackout](plan/16-blackout.md) |
| 18 | [Every screen and sense](plan/18-screens-and-senses.md) | To do | [blackout](plan/16-blackout.md) |
| 19 | [Release](plan/19-release.md) | To do | [blackout](plan/16-blackout.md), [story-reveal](plan/17-story-reveal.md), [screens-and-senses](plan/18-screens-and-senses.md), [resume-lab](plan/12-resume-lab.md), [city-signs](plan/06-city-signs.md) |
| 20 | [The arcade upgraded](plan/20-arcade-upgrade.md) | In progress | - |

### To do (14)

| # | Plan | Tasks | Blocked by | Summary |
| - | ---- | ----- | ---------- | ------- |
| 6 | [The city's remaining signs](plan/06-city-signs.md) | 0/5 | - | Four more things in the city that mean something in the system: hot key, dead letters, terms and leases, leader change. |
| 7 | [A non-engineer's walk](plan/07-non-engineer-walk.md) | 0/4 | - | A non-engineer plays the journey before the Blackout is built, to find the tedious or too clever. |
| 8 | [Draw the told beats](plan/08-told-beats-drawn.md) | 0/3 | - | Draw the beats the story only tells: the safehouse sweep, the drone dive, the run's wave, dive and beam. |
| 9 | [More horrific drones](plan/09-horrific-drones.md) | 0/5 | - | The Watcher's drones become more horrific, keeping their beams and patrols. |
| 10 | [Sound pass](plan/10-sound-pass.md) | 0/4 | - | Each part of the game gets sound that is great for its own part and emotion, in one spirit. |
| 11 | [Drum and bass for the break-in](plan/11-breakin-music.md) | 0/5 | [sound-pass](plan/10-sound-pass.md) | The break-in plays a drum and bass, hacking track. |
| 12 | [The résumé lab on the engine](plan/12-resume-lab.md) | 0/6 | - | Move the résumé lab's two simulations onto the city's engine and delete the old ones. |
| 13 | [Journey cinematics: camera, kill animations, pacing](plan/13-journey-cinematics.md) | 0/6 | [horrific-drones](plan/09-horrific-drones.md), [told-beats-drawn](plan/08-told-beats-drawn.md) | The journey's camera, cinematics, kill animations and pacing get a pass. |
| 14 | [Places redesign](plan/14-places-redesign.md) | 0/5 | - | Each section's place matches the new look, mixing grown, corrupted and real structures, with the Watcher hunting you. |
| 15 | [Ward flow: travelling through a ward](plan/15-ward-flow.md) | 0/8 | - | Each ward is a mostly linear route with side branches, résumé structures to enter, events solved by commands, and a themed fight at the end. |
| 16 | [The Blackout in the city](plan/16-blackout.md) | 0/9 | [non-engineer-walk](plan/07-non-engineer-walk.md), [places-redesign](plan/14-places-redesign.md) | The Blackout becomes fault scripts on the real city, in first person, ending in the tower. |
| 17 | [The story's end](plan/17-story-reveal.md) | 0/4 | [blackout](plan/16-blackout.md) | The ending: the Watcher is Tyler, who hands the recruiter his résumé. |
| 18 | [Every screen and sense](plan/18-screens-and-senses.md) | 0/7 | [blackout](plan/16-blackout.md) | Check every scene on phones, a weak GPU, reduced motion, keyboard only, sound, and speed. |
| 19 | [Release](plan/19-release.md) | 0/6 | [blackout](plan/16-blackout.md), [story-reveal](plan/17-story-reveal.md), [screens-and-senses](plan/18-screens-and-senses.md), [resume-lab](plan/12-resume-lab.md), [city-signs](plan/06-city-signs.md) | Playtests, confirmed facts, and the owner's sign-off to publish on GitHub Pages. |

### In progress (3)

| # | Plan | Tasks | Blocked by | Summary |
| - | ---- | ----- | ---------- | ------- |
| 1 | [Frame budget](plan/01-frame-budget.md) | 1/8 | - | Find where a frame's time goes in the chase and the arcade, then fix it at the root, not with a lower resolution. |
| 5 | [FOUR NINES' darker words](plan/05-arcade-darker-words.md) | 5/5 | - | FOUR NINES turns darker in words and richer to look at, with a back-room kart track. |
| 20 | [The arcade upgraded](plan/20-arcade-upgrade.md) | 6/7 | - | The arcade gets structure (vault, columns, bays, an unreachable gallery), moving machines and one palette. |

### Reviewing (owner signs off) (0)

Nothing.

### Done (22)

| # | Plan | Tasks | Blocked by | Summary |
| - | ---- | ----- | ---------- | ------- |
| - | [Fix: flattened voxels on people near tentacles](plan/crowd-flattening.md) | 3/3 | - | Fix the flattened voxels on the people the tentacles reach. |
| - | [Steam when you eat or drink](plan/eat-drink-steam.md) | 5/5 | - | A puff of steam when you eat or drink at the stall and the bar. |
| - | [First person and the journey](plan/first-person-and-journey.md) | 2/2 | - | First person everywhere, typed steps, the visor and quick-time events on the walk; try it end to end. |
| - | [Sound and spray as ground rises](plan/ground-rise-sound.md) | 5/5 | - | Sound and spray as a solved way rises out of the water. |
| - | [The journey's content](plan/journey-content.md) | 2/2 | - | The journey's puzzles, rewards and crew lines, playable from the causeway to the summit. |
| - | [Harder quick-time events on the journey](plan/journey-quick-time.md) | 4/4 | - | The journey's watched stretches come more often and give less time. |
| - | [A bigger, living street](plan/living-street.md) | 5/5 | - | A longer, darker, living street: people, dogs, ads that watch you, a scary alley. |
| - | [A new way in (break-in, scan, dive)](plan/new-way-in.md) | 2/2 | - | The break-in, scan, dive and the calm-to-angry turn that open the game. |
| - | [Clean up the opening](plan/opening-cleanup.md) | 4/4 | - | The opening's first half tidied: one place model, one machine tree, packages by when and where. |
| - | [The tutorial (the opening)](plan/opening-tutorial.md) | 8/8 | - | The opening, street to harbour: FOUR NINES, the chase, the fall, the safehouse, the run. |
| - | [Playwright](plan/playwright.md) | 11/11 | - | Playwright: jump specs through the state machine, and a full playthrough; unit/integration split. |
| - | [Storybook](plan/storybook.md) | 12/12 | - | Storybook for every Svelte screen, and a Stage that shows one 3D part alone, live. |
| - | [Tendrils: more menace, more detail](plan/tendril-menace.md) | 5/5 | - | The red tendrils turn more menacing and gain detail, no longer flat against the ward look. |
| - | [The fall: a real fall, in legs](plan/the-fall.md) | 7/7 | - | The fall becomes a real fall in three legs: spinning voxels all round, the city (buildings, cars, people) falling into the maw with you, the dodges as objects in it, and your legs seen. |
| - | [The way in by train](plan/train-arrival.md) | 6/6 | - | The way in by Tokyo commuter train through a circuit-board town to the voxel city. |
| - | [The visor](plan/visor.md) | 9/9 | - | A cooler visor with your status (signal, alias) built into its top right. |
| - | [The city in the new voxel look](plan/voxel-wards.md) | 3/3 | - | All ten wards of the city built in the voxel look. |
| - | [Ward palette: the neon goes](plan/ward-palette.md) | 5/5 | - | The neon green, yellow, blue and purple leaves the wards and pods; red stays, and zones read another way. |
| - | [Ward views](plan/ward-views.md) | 6/6 | - | Fix the stands and views in five wards, and frame the espresso bar's sign on a phone. |
| - | [The Watcher: an eye in the maw](plan/watcher-maw.md) | 10/10 | - | The Watcher becomes one creature, an eye set in the great maw, drawn rougher and more vector; the street's mouths and the drones follow its look. |
| - | [The Watcher's skin](plan/watcher-skin.md) | 7/7 | - | Everything the Watcher grows or takes over wears one skin: fleshy and horrific, cindering, dim, with a swell and a faint electric pulse running through it. |
| - | [Arms, the wrist deck, legs and the chase's moves](plan/wrist-deck.md) | 6/6 | - | Voxel arms, the wrist deck, legs and parkour, and seven chase legs with fights; four phases built. |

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
