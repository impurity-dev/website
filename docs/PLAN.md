# Plan: the city is the system

A first-person adventure, played by typing, through a city that is also a distributed
system. The résumé is inside it and never locked. How the built code works is in
`CLAUDE.md`; this file holds what is left and the design it has to follow. Older plans and
status reports are in git history.

## Rules

1. **Done** means shown: a test, a planted bug for every new rule (`pnpm test:mutations`),
   and for anything visible, real browser captures at 1600x900 and 390x780. `CLAUDE.md`
   and this file are updated with it.
2. Nothing is dropped, replaced or postponed without the owner agreeing, asked first.
3. Reports say done, not done or changed. Nothing is called heard or felt that was only
   measured or seen in a still.
4. Content is never locked: `cd`, `skip`, `ghost`, `blackout` and `/resume` always work.
5. Claims about the owner come only from `src/lib/content/`.

## Where we are (2026-12-03, on `main`, not pushed)

**Done and committed:** the state machines and buses; layout by feature; the one engine the
city runs on, shown live in the city; the city and the five places as one living lattice;
five doors and the warp between them; seven Linux puzzles from the harbour to the tower.

**Built and committed, not yet judged:**

- Quick-time events on the walk, from the eye and the drones.
- First person in every realm: no hands, one lens, a view the log never moves; typing turns
  your head and locks on; looking offers the command; `step` and `turn`; a light visor.
- Part of the journey's content (item 3): a reading task before each section's reward,
  `skip reward`, crew lines for wards and rewards.

## Next, in order

◆ = stops for the owner's judgement before the next item begins.

| #    | What                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Done when                                                                                                                          |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| 1 ◆  | **Try what is built:** the new camera and the quick-time events, in a real browser.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | The owner accepts them or says what to change; planted bugs all caught.                                                            |
| 2 ◆  | **Finish first person** (built, not committed; waiting on the owner’s judgement): a movement for each typed action, the warp and `intro` through your eyes.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | One run from "Hack in" into a section and out again that never leaves first person.                                                |
| 3    | **Finish the journey’s content** (done 2026-12-03: one full visit from “Hack in” to the summit with all five rewards, played in the browser at desktop and phone sizes, not committed).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | One full run from “Hack in” to the tower with every section’s reward, `skip` and `cd` working at every step.                       |
| 3b ◆ | **A new way in** (owner, 2026-12-03): you break into the grid before the biometric scan, with subtle foreshadowing; then roam outside the city, unable to reach the gates, until a staged capture starts the tutorial. Directed looks and movements run by state machines.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | One run from “Hack in” through break-in, scan, roaming, capture and tutorial at both sizes; the owner judges the story and pacing. |
| 3c ◆ | **A happy start that turns** (owner, 2026-12-03; replaces 3b's roam on the water and the causeway): the dive lands you in a calm, Tokyo-inspired cyberpunk street in Tron colours (cyan, blue, white light on dark; nothing red), its ground flat and still. You go into an arcade first: it is the tutorial (`ls`, `cd` to a machine, `cat` its board, `take` a prize, `hint`/`skip`), its cabinets original games, never copies. Hints that something watches stay subtle (a dome camera turned your way, the claw following you, your alias already top of a board years ago, a 見 sign flickering out of step, the music skipping a beat). When you are caught the world turns while you watch: tentacles come out of the buildings and **the ground becomes the moving water**, colours go to the angry red. From then on what you stand and walk on are **our hacks**: platforms in hacker-green (Matrix) colours, made inside the angry world as you go. Built in stages, captures after each: (a) the calm/angry change, still ground to water, Tron to red, green platforms; (b) the street and arcade; (c) the tutorial machines; (d) the hints; (e) the capture and the wave. | One run from “Hack in” through the arcade, the capture and the change at both sizes; the owner judges the look, story and pacing.  |
| 4 ◆  | **The Blackout in the city** (below).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Every wave won fully equipped and with nothing; each tempting mistake behaves as stated; a non-engineer can say why.               |
| 5    | **The city's remaining signs:** a hot key at the cache, dead letters and partitions as barges, the tower's terms and leases, a captured leader change and slow machine.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Each row of the meaning table has a capture of it happening.                                                                       |
| 6    | **The résumé lab on the engine:** both panels become views of it and the two old simulations go (rollout, drain, autoscaler and coordinators moved over). `/resume` still loads no 3D and prints.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | The old lab's tests pass or have equivalents; captures and a printout.                                                             |
| 7    | **Every screen and sense:** phones at 390x780 and 375x667 (doors cropped, corner buttons over text), a weaker GPU and a message without WebGPU, reduced motion, keyboard only, sound by ear, speed and load time.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | A checklist of every scene on every setting, filled in with captures.                                                              |
| 8 ◆  | **Release:** two non-engineers and one engineer play it and what trips them is fixed; the owner confirms the facts below.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | The owner signs off. Nothing is published until asked.                                                                             |

### Item 4: the Blackout

- The four waves become fault scripts on the engine, played in first person on the real
  city: wards go dark, canals back up, the bridge breaks, the eye grows as the system
  fails. The old model and its flat drawing are deleted.
- Faults are chapters of the hub's machine: things you walk to and fix. A deck going dark
  ahead is a typed `jump`; a sentry may hold a chokepoint with a typed phrase.
- Rewards change what you can **do**; every wave stays winnable with none, and the skipping
  jokes stay.
- The region-split wave teaches a merge that keeps both concurrent writes (`merge.ts`).
  Newest-write-wins silently loses one and is never called safe.
- The last wave is in the tower, with its own ending (the city lights up ward by ward), the
  incident review and contact, and its own music and effects.

## Not scheduled: keep or drop?

Promised at some point and not built. The suggestion is only that.

| What                                                             | Suggestion              |
| ---------------------------------------------------------------- | ----------------------- |
| Sound and spray as ground rises out of the water                 | Keep, with item 2       |
| A non-engineer's walk before the Blackout is built               | Keep, before item 4     |
| Free walking with keys, beyond typed steps                       | Decide after item 1     |
| Drones patrolling particular routes                              | Drop                    |
| Something to find in each ward by watching the system            | Drop: the puzzles do it |
| A state for entering a door; walking inside the crossing's state | Drop: nothing shows     |
| A finishing pass on Edge, Service Row and the Ledger Quarter     | Drop: restyled since    |

## Waiting on the owner

**To judge:**

- The camera: lens and eye height, how fast the head comes round, walking pace, the visor,
  whether typed steps are enough, and whether "vice versa" (looking offers the command) is
  what was meant.
- Quick-time events: how often, how long you get, whether being thrown back is too far.
  Assumed: they interrupt only walking, never a puzzle.
- The journey: pace, the summit view, the 58 s run from the Derived Yards to the tower.
- The places: rebuilt from their old blocks, or redrawn as grown things? Edge strength, the
  Archive's flat walls, the smaller street pulses.
- All sound, by ear.

**Before release:** the career facts (the summary and "Distributed Applications Expert",
project evidence, the derived projects, combined Liberty Mutual roles, "Principal Engineer
3.5 years after joining", Rust and Python with no job example); permission to describe
current Oracle work; a host.

## Design that binds

### First person, played by typing

- The camera is your eyes, in every realm. No hands or body are drawn.
- One lens for each screen shape; the log never moves the view; no lean, zoom or orbit.
- It moves because something was typed, or something you can see happens to you. It turns
  before it walks and never jumps.
- Typing a thing's name turns you to it slowly and marks it; looking at a thing offers what
  to type.
- A thin visor may frame the view; it covers little and takes no clicks.

### One living lattice

- A single cell size, one thin-instanced mesh per skin, no voxel text, no noisy per-voxel
  variation. Everything looks alive; organic rather than physically real. Light swells
  through each structure like the sea, each in its own time; cubes do not move on their
  own (tried and rejected by the owner, 2026-12-03).
- State shows through per-instance data, never by rebuilding meshes.

### The city means the system

Every moving thing comes from system state; decoration that looks like traffic or failure
and means nothing is removed.

| In the city              | In the system                       |
| ------------------------ | ----------------------------------- |
| Landmass                 | Region                              |
| Ward on its own rock     | Availability zone                   |
| Pod, and its flash       | Machine, and its agent's heartbeat  |
| Ring filling round a pod | A job being made                    |
| Street, and its pulses   | A service dependency, and requests  |
| Canal                    | Partitioned log                     |
| Crown                    | Leader of a group                   |
| Lots in rising columns   | Slots of keys moving between shards |
| Bridge                   | Network link; it can be cut         |
| The central tower        | Control plane and consensus store   |

The route runs west to east as a request travels (harbour, Edge, Service Row, Cache Market,
Ledger Quarter, Canals, Derived Yards), with the tower, seized by the Watcher, to the north
of Service Row. Three zones cut across it, each quorum with a member in each. The west
region is only looked at until the Blackout.

### Sections and rewards

| Section    | Building                 | Reward, and what it must do in the Blackout                             |
| ---------- | ------------------------ | ----------------------------------------------------------------------- |
| about      | The Registry             | **Objective:** set what is shed first                                   |
| skills     | The Platform Works       | **Kit:** safe forms of actions (gradual rollback, backoff with jitter)  |
| experience | The Ledger Archive       | **Lens:** metrics and traces on the city; without it, symptoms only     |
| projects   | The Derived Yards        | **Map and Replay:** dependency lines, blast radius, replay from the log |
| contact    | The Relay, at the bridge | **Line:** call for help at any time                                     |

### The journey

- The first visit is guided along a request's path; afterwards any order.
- A puzzle says what the world must look like, never which keys to type. The crew names what
  is wrong, not the command, until `hint` has climbed its ladder. Wrong ways do something
  believable and recoverable.
- A failed quick-time event costs signal or a step back, never access.
- The risk to watch: tedious, or too clever for a recruiter. Only people who are not
  engineers can tell; `cd` and `/resume` are the quick way.
