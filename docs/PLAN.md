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
4. Content is never locked: `skip`, `ghost`, `blackout` and `/resume` always work, and `cd` does
   once the opening is over. (Owner, 2026-12-05: during the opening, `/home/tyler` is
   `Permission denied`; `skip tutorial` and `/resume` are the ways there.)
5. Claims about the owner come only from `src/lib/content/`.

## Where we are (2026-12-05, on `main`; history rewritten locally, not force-pushed)

**Now: the tutorial (item 1, `docs/TUTORIAL.md`).**

- **T1 to T6 committed, waiting on the owner's judgement:** the street, IRIS's room, its verbs,
  the lessons and the people, its screens and sounds, the tells and the subliminal layer. Open:
  the Noto Sans JP subset (its download was blocked; the owner runs it).
- **T7 redesigned by the owner (2026-12-05), `docs/TUTORIAL.md` 16:** the visit starts on a
  Japanese commuter train into the city; leaving IRIS, the city's own voxels come alive behind
  you (no separate sea: it transforms into the evil world); you run with `cd`, choosing your way
  through more of the neighbourhood, prizes opening ways and up a falling train, to the cliff
  behind the shutter; you fall, typing through quick-time events (misses cost signal), and a
  green portal under you takes you to a safehouse in leaked memory; later valgrind finds it and
  you run through the hostile world to the hub.
- **T7a built, not committed, waiting on the owner:** leaving IRIS, the street's tell, `stir`,
  `cd <section>` asking first in the tutorial, `skip` and `skip tutorial`.
- **The superseded T7b** (the sea down the street) is built and not committed; its parts are
  reused or removed in T7c (16.3).
- **T7b built (2026-12-05), not committed, waiting on the owner:** the train in, the line through
  its tunnels and past the calm city, the station IRIS-MAE bridging the street, the walk down
  through the gates (`docs/TUTORIAL.md` 16.3.1). Open: the font subset for 次, は, 前.
- **T7c built (2026-12-05), not committed, waiting on the owner:** out of IRIS the city's own
  voxels wake from IRIS outward (the ground heaves, buildings decay, grow tentacles or twist,
  all red; no sea), the street falls away behind you a stretch at a time, you run three legs of
  `cd` ways (a lash and lost signal if you dawdle), and the shutter gives way onto a drop
  (`docs/TUTORIAL.md` 16.3.2).
- **The story's end decided (owner, 2026-12-05):** the big bad is the Watcher in the Rain, and
  at the end it is the owner (below, "The story's end").
- **T7d built (2026-12-05), not committed, waiting on the owner:** the chase is five legs now,
  off the street through the buildings into a quarter behind it (a shotengai, arches with bars
  in them), up the train as it comes off its rail there and through it to the station, and
  down to the shutter; prizes from IRIS open ways of their own, and the snow globe spares a
  strike (`docs/TUTORIAL.md` 16.3.3).
- **T7e built (2026-12-05), not committed, waiting on the owner:** off the edge and down the
  chasm, three typed quick-time events (the city's voxels thrown at you, a tentacle; a miss
  costs signal), then a green portal under you, a voxel ring round a shader-drawn vortex whose
  light falls on the world (`docs/TUTORIAL.md` 16.3.4).
- **T7f built (2026-12-05), not committed, waiting on the owner:** the safehouse is an island
  of leaked memory in the live heap, and the briefing teaches evading the Watcher in the Rain
  in eight short beats (`docs/TUTORIAL.md` 16.3.5).
- **T7g built (2026-12-05), not committed, waiting on the owner:** valgrind finds the leak and
  frees the safehouse round you; you run the causeway through the hostile world, a typed word
  on each leg, to the harbour (`docs/TUTORIAL.md` 16.3.6).
- **Also built (2026-12-05), not committed:** the shell is a Linux tree, the résumé in
  `/home/tyler`, `Permission denied` until the opening is over, full paths only; the break-in
  is a recruiter booting WINSLOW's recruiting suite, and WINSLOW, its AI butler (one icon
  everywhere), is the opening's guide until the eye turns and overruns him.
- **T7h** (owner, 2026-12-05: "the train is materialized too close, it's not epic"): the ride
  in redone. The train comes from really far away and really fast, into the tunnel, and arrives
  inside the station after it; the tunnel's lights flicker as you pass through.
- **T8 built (2026-12-05), not committed, waiting on the owner:** the Watcher in the Rain named
  and given its voice; the dead cover helpers removed; the whole opening played uncut in the
  browser at about 60 frames a second (`docs/TUTORIAL.md` 16.3.7).
- **T7h built (2026-12-05), not committed:** the train sets off 1,300 out across the country, at
  70 a second (five times as fast), past coarse outskirts and then the calm city, still at speed
  into the tunnel, braking inside it to stop at the platform; in the tunnel the carriage is dark
  but for each lamp flashing by, a few stuttering (`tunnelLightAt`, the town shader's `tunnel`).
  The atlas keeps the line's corridor clear of the city's country (`Site.corridor`).
- Quick-time events on the walk, from the eye and the drones.
- First person in every realm: no hands, one lens, a view the log never moves; typing turns
  your head and locks on; looking offers the command; `step` and `turn`; a light visor.
- Part of the journey's content (item 3): a reading task before each section's reward,
  `skip reward`, crew lines for wards and rewards.

## Next, in order

◆ = stops for the owner's judgement before the next item begins.

| #    | What                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Done when                                                                                                                            |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| 1 ◆  | **The tutorial: the train in, the street and the arcade, and the way to the hub** (owner, 2026-12-03, redesigned 2026-12-05). Spec: `docs/TUTORIAL.md`. A Japanese commuter train brings you into a calm, Tokyo-inspired city in Tron colours; the arcade, IRIS, is the tutorial, a room you walk, look round and interact with like a typing adventure, retro and cyberpunk, with VESPER in disguise as its attendant, a jukebox of 80s synthwave, subliminal messages everywhere and subtle tells that something watches. Leaving it, the city's own voxels come alive and you run from it with `cd`, off a cliff, through a typed fall, into a green portal, to a safehouse in leaked memory, until valgrind finds it and you run through the hostile world to the hub. Built in stages T1 to T8 (T7 in steps T7a to T7g, spec section 16).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | The spec's "Done means": tests, a journey test, planted bugs, captures at both sizes, a long-task trace; the owner judges at each ◆. |
| 1a ◆ | **Clean up the opening's first half** (owner, 2026-12-04: "the code has deteriorated"; T3 paused, parked on `wip/t3-verbs`). From the dive to leaving the arcade: one place model (spots, things, verbs as pure data and reducers) behind the street and the arcade; the opening as one machine tree whose inputs and outputs are events on the bus (no reply field, no flat snapshot diffed by the world); the world follows those events. Steps 1-3 done (6248782). Then (owner, 2026-12-04) the packages reorganised by when and where: `kit/` (shared across chapters), `visit/` (one folder per chapter, in order; chapters never import each other but for the listed crossings), `sims/`, `resume/`. Step 4 done: `EntryController` split into `Head`, `Walker`, `Builder`, `Overlays`, `Hunt` and `Traveller` (`app/world/`), each tested on its own. Steps 5 and 6 done: the street's stands, its way and what it looks at are defined once (`visit/street/stands.ts`; a way walked on foot is `engine/cameras/way.ts`, the causeway keeps only buoy to harbour); the street is drawn by its own `StreetSet`, handed to the city as a district by the world host, its site in the world shared through `kit/atlas`, and `street.ts` split into layout, buildings, furniture, train and signs. The only crossings left are `story -> street/arcade` and `city -> later`. The second half (stir to the hub) is to be redone afterwards. | Tests check states and events, not wording; planted bugs updated; captures at both sizes; nothing the visitor sees changes.          |
| 1b ◆ | **The city in the new voxel look** (owner, 2026-12-04): the kit the street is rebuilt with (finer cubes, materials, solid varied buildings, rooftops, lit windows) applied to every ward, the harbour first.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | The owner accepts the street's look first; then captures of every ward at both sizes.                                                |
| 2 ◆  | **Try what is built** (waiting on the owner): the new camera and the quick-time events, in a real browser.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | The owner accepts them or says what to change; planted bugs all caught.                                                              |
| 3 ◆  | **Finish first person** (built, not committed; waiting on the owner's judgement): a movement for each typed action, the warp and `intro` through your eyes.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | One run from "Hack in" into a section and out again that never leaves first person.                                                  |
| 3a   | **Finish the journey's content** (done 2026-12-03: one full visit from "Hack in" to the summit with all five rewards, played in the browser at desktop and phone sizes, not committed).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | One full run from "Hack in" to the tower with every section's reward, `skip` and `cd` working at every step.                         |
| 3b   | **A new way in** (done 2026-12-03, not committed): the break-in on the CRT, the scan on its glass, the dive into the grid. Its roam on the water is replaced by item 1. The calm/angry turn (was 3c stage a) is built: still ground to water, Tron to red, green platforms, driven by the visit's mood (`app/atmosphere.ts`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | The owner judges the break-in, the scan, the dive and the music.                                                                     |
| 4 ◆  | **The Blackout in the city** (below).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Every wave won fully equipped and with nothing; each tempting mistake behaves as stated; a non-engineer can say why.                 |
| 5    | **The city's remaining signs:** a hot key at the cache, dead letters and partitions as barges, the tower's terms and leases, a captured leader change and slow machine.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Each row of the meaning table has a capture of it happening.                                                                         |
| 6    | **The résumé lab on the engine:** both panels become views of it and the two old simulations go (rollout, drain, autoscaler and coordinators moved over). `/resume` still loads no 3D and prints.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | The old lab's tests pass or have equivalents; captures and a printout.                                                               |
| 7    | **Every screen and sense:** phones at 390x780 and 375x667 (doors cropped, corner buttons over text), a weaker GPU and a message without WebGPU, reduced motion, keyboard only, sound by ear, speed and load time.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | A checklist of every scene on every setting, filled in with captures.                                                                |
| 8 ◆  | **Release:** two non-engineers and one engineer play it and what trips them is fixed; the owner confirms the facts below.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | The owner signs off. Nothing is published until asked.                                                                               |

### The story's end (owner, 2026-12-05)

- **The big bad is the Watcher in the Rain.** Much more sinister than it is now: Lovecraftian,
  something vast and old that the city's voxels come alive for, never fully seen. Its name,
  its lines and how it is shown are rewritten for this (the opening still never names it
  before the safehouse).
- **The anonymous intruder is the recruiter.** The visitor's alias, the break-in and the hunt
  are someone outside trying to get at the owner's systems.
- **The ending:** once the Watcher in the Rain is defeated, it is the owner, Tyler, behind the
  curtain all along. He realises the intruder only wanted to hire him, the music turns
  happy-go-lucky, and he steps out from behind the curtain and hands the recruiter his résumé.
- The rename and the voice pass are part of T8 (owner, 2026-12-05); the reveal comes at the end
  of the Blackout's last wave in the tower.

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
  incident review and contact, and its own music and effects. The ending is the reveal
  ("The story's end", above): the Watcher in the Rain is the owner, who hands over his résumé.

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

- One thin-instanced mesh per skin, no voxel text. Everything looks alive. Light swells
  through each structure like the sea, each in its own time; cubes do not move on their
  own (tried and rejected by the owner, 2026-12-03).
- **Changed by the owner (2026-12-04): arrival on the ground, in a closed street.** No green
  platform to start on: you stand on the street's road. The street is closed off (no view
  into the distance); it is the place to explore. The world is built in front of you as you
  arrive, as a shader effect: the ground, then everything rising bottom up in a ripple, a short
  view of it (`engine/effects/build.ts`).
- **Changed by the owner (2026-12-04): a proper voxel city.** The old lattice was "too blocky
  and uniform" and walls could be seen through to the empty floor. Cubes may now be finer
  where they are seen up close, and each cube has a **material** (concrete, dark or lit
  glass, metal, trim, awning, lantern, neon): chosen surfaces, not random noise. Buildings
  are solid, varied (setbacks, heights, roofs), cluttered (frames, sills, balconies, AC
  units, pipes, fire escapes, shutters), lived in (some windows lit), with rooftops (tanks,
  antennas, dishes) and more city behind them. The street is rebuilt first as the sample;
  the wards follow as item 1b once the owner accepts it. The text signs stay (liked).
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
