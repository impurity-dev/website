# Unified plan: the city is the system

One city that is also one distributed system. Walking it follows a request through the
system; what happens to the system happens to the city; the last fight is an outage in the
streets you walked. Ideas come from _Designing Data-Intensive Applications_ (DDIA) and
from container orchestrators (never named on screen).

## Rules for carrying this out

1. An item is **done** only when its "done when" is shown: a test, and for anything
   visible, a real browser capture.
2. Nothing is dropped, replaced or postponed without the owner agreeing. A change of
   approach is asked about first, not reported afterwards.
3. Every report lists the phase's items as done, not done or changed.
4. Content is never locked: `cd`, `skip`, `ghost`, `blackout` and `/resume` always work.
5. Claims about the owner come only from `src/lib/content/`.

## 1. What is outstanding today

### Promised for the redesign, missing or only partly built

| #   | Item                                                    | Today                                                                | Phase   |
| --- | ------------------------------------------------------- | -------------------------------------------------------------------- | ------- |
| A1  | The hub is a city you travel through                    | The old tower hub, with five separate street scenes behind its gates | 3       |
| A2  | Doors are buildings you search for                      | Two forks and three landmarks in a side scene                        | 3       |
| A3  | A reward at the **end** of each section                 | `take` works the moment you arrive                                   | 5       |
| A4  | Rewards help in the fight                               | They only change what is shown; no wave rule reads them              | 6       |
| A5  | The crew introduces the rewards and the fight           | No dialogue mentions either                                          | 5       |
| A6  | The opening leads into the new journey                  | One line changed                                                     | 5       |
| A7  | The signal pulses from the right direction              | Text and a highlighted button                                        | 3       |
| A8  | Epic, scary boss: city darkening, the Eye feeding on it | A flat drawing behind panels                                         | 6       |
| A9  | The boss runs on a real engine                          | A separate small model, a third simulation                           | 2, 6    |
| A10 | Test with a non-engineer before building on it          | Skipped                                                              | 3, 6, 9 |

### Correctness

| #   | Item                                                                                                                                                                                      | Phase                      |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| B1  | The Split wave calls newest-write-wins a "safe merge rule". It converges, but silently discards concurrent writes. The wave and its lesson must say so and teach a merge that keeps them. | 0 (wording), 2 (mechanism) |
| B2  | The résumé pipeline uses the same rule for statuses and dependencies. State the trade-off there; decide per kind of data whether losing a concurrent write is acceptable.                 | 2                          |
| B3  | The pipeline assumes its leadership and group coordinators never fail. In the city they run on the consensus store.                                                                       | 2                          |

### Left over from earlier work

| #   | Item                                                                                                                                                                                                                                  | Phase              |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| C1  | `CLAUDE.md` still says four realms are old-style; the code builds all of them as explorable places                                                                                                                                    | 0                  |
| C2  | The static adapter (4.x) expects a newer SvelteKit than is installed                                                                                                                                                                  | 0                  |
| C3  | Pipeline lab is overloaded from about 7 events/s; the slider reaches 25 and nothing explains it                                                                                                                                       | 0                  |
| C4  | Lab not re-checked in a browser after its last changes                                                                                                                                                                                | 0                  |
| C5  | Planted-bug scripts live only in temporary storage; none exist for the Blackout or search                                                                                                                                             | 0, then each phase |
| C6  | Phones: side landmarks partly off screen; other views need a full pass                                                                                                                                                                | 8                  |
| C7  | Sound has been measured, never listened to; the new scenes have no sound of their own                                                                                                                                                 | 8                  |
| C8  | Speed only measured on an RTX 4080; motion judged from still frames                                                                                                                                                                   | 8, 9               |
| C9  | Reduced motion only partly checked                                                                                                                                                                                                    | 8                  |
| C10 | Career facts unconfirmed: new summary and "Distributed Applications Expert", project evidence, the derived projects, combined Liberty Mutual roles, "Principal Engineer 3.5 years after joining", Rust and Python with no job example | 9 (owner)          |
| C11 | Permission to describe current Oracle work publicly                                                                                                                                                                                   | 9 (owner)          |
| C12 | No host chosen; nothing published                                                                                                                                                                                                     | 9 (owner)          |

Older hub requests (one shared heartbeat, the eye's gaze affecting everything, calmer
rain, a clearer tower and districts) are absorbed into phases 3 and 4, where the old hub
is replaced.

## 2. The city blueprint

### What each thing in the city means

| In the city                         | In the system                     | DDIA idea                  |
| ----------------------------------- | --------------------------------- | -------------------------- |
| Landmass                            | Region                            | multi-region replication   |
| Walled ward on its own rock         | Availability zone                 | correlated failure         |
| Building                            | Machine                           | partial failure            |
| Lit module assembling on a building | Service instance being scheduled  | self-healing               |
| Street of one colour                | A service and its replicas        | stateless scaling          |
| Light travelling a street           | Request                           | latency, timeouts, retries |
| Canal with barges                   | Partitioned log with messages     | streams                    |
| Beacon on one of three towers       | Shard leader and its followers    | replication, failover      |
| Bridge                              | Network link; it can be cut       | unreliable networks        |
| Roof lamp                           | Machine agent's heartbeat         | failure detection          |
| The central tower                   | Control plane and consensus store | consensus, leases, fencing |

Every moving thing must come from system state. Decoration that looks like traffic or
failure but means nothing is removed.

### Layout: the route is a request's journey

```
                 WEST REGION (replica, seen across the water)
                              ║ bridge: cross-region replication
 harbour ─► EDGE ─► SERVICE ROW ─► CACHE MARKET ─► LEDGER QUARTER
            ingress  gateway, APIs   hot keys       shards: leader + 2 followers,
            limits   instances                      one per zone
                         │                              │ outbox
                         │                              ▼
                         │                      THE CANALS (log, consumers, dead letters)
                         │                              ▼
                         │                      DERIVED YARDS (graph, search, batch)
                         ▼
              THE TOWER: control plane (consensus store, scheduler, controllers).
              The Watcher has seized it. It is visible from everywhere.
```

Three zones cut across the east region, so losing a zone damages every ward but destroys
none. Each stateful quorum has one member in each zone.

### Where the résumé lives

| Section    | Building                              | Why there                                       | Reward and what it does in the fight                                                               |
| ---------- | ------------------------------------- | ----------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| about      | The Registry, at the Edge             | where identity is resolved                      | **Objective:** set what is shed first; shed the wrong thing without it                             |
| skills     | The Platform Works, Service Row       | capabilities run as services                    | **Kit:** safe forms of actions (gradual rollback, backoff with jitter); without it only blunt ones |
| experience | The Ledger Archive, Ledger Quarter    | an append-only record in order                  | **Lens:** metrics and traces on the city; without it, symptoms only                                |
| projects   | The Derived Yards                     | the knowledge graph and replay are derived data | **Map and Replay:** dependency lines, blast radius, replay from the log                            |
| contact    | The Relay, at the inter-region bridge | the line out                                    | **Line:** call for help at any time                                                                |

### Travelling it

- Cover to cover between places that are really connected. You can only walk along a
  street, canal or bridge, so the route teaches the architecture.
- The first visit is guided along a request's path; afterwards any order.
- A `map` view shows the same city as an architecture diagram, with your position and the
  live health of each part. It is also the phone's way of staying oriented.
- Each ward has one thing to find out by watching the system (follow a request to its
  database, find which tower leads), which leads to the section's building.
- Shell words act on what you see: `ps`, `kill`, `cat`, `ls` as now, plus `trace` (follow
  one request through the streets), `top` and `logs`.
- `cd <section>` still goes straight there.

## 3. The engine

One pure, seeded, deterministic system model in `src/lib/system/`, used by the city, the
Blackout and the résumé lab. One clock, one network, one set of node identities.

- **Reused:** consensus, scheduler, controllers and machine agents from `resume/sim/`;
  the replicated log, consumers, mirrors, graph, dead letters and replay from
  `resume/pipeline/`.
- **New:** topology of regions, zones and machines; request path with timeouts, retries,
  backoff, circuit breakers and rate limits; cache with hot keys and stampedes;
  partitioned database with single-leader replication per shard, replication lag, failover
  with fencing, and rebalancing; outbox between database and log; load shedding by
  priority; merges that keep concurrent writes where they matter.
- **Live checks:** no acknowledged write lost under the stated durability setting, one
  leader per term, stale leaders fenced, partition and consumer limits respected, regions
  converge, no concurrent write dropped where the data forbids it.
- Where the model simplifies, the code and a `man` page say how.

## 4. Phases

Each ends playable, with tests, planted-bug checks (in a copy), browser captures and the
item list. **Gate** means the owner approves before the next phase starts.

### Phase 0: solid ground (carried out 2026-12-01)

| Item                  | Status                                                                 |
| --------------------- | ---------------------------------------------------------------------- |
| Commit the first pass | Done: branch `city-redesign`                                           |
| B1 wording            | Done. The mechanism (a merge that keeps both changes) is still phase 2 |
| C1 stale `CLAUDE.md`  | Done                                                                   |
| C2 adapter            | Done: static adapter 3.0.11                                            |
| C3 overload explained | Done: detected from the backlog                                        |
| C4 lab in a browser   | Done. Found and fixed: both graphs had no size on phones               |
| C5 planted-bug runner | Done: `pnpm test:mutations`, including the Blackout and search         |

- Commit the current first pass (owner's go-ahead).
- B1 wording, C1, C2, C3 (say on the page when consumers are saturated), C4.
- C5: move the planted-bug runner into `scripts/`, working only on a copy.
- **Done when:** all checks pass and the lab is captured in a browser.

### Phase 0.5: machines and messages (owner's requirement, added 2026-12-01)

Every later phase builds on this, so it comes before the city.

**One base state machine** (`src/lib/machine/`): synchronous, with a declared list of
allowed moves per state, enter and exit hooks, event handlers, and an optional child in
any state. Events go to the innermost machine first. Entering a state starts its child
and leaving stops it. Work raised during a move runs after the move has finished.

**A machine of machines** (`src/lib/experience/`):

```
app: chooser → boot → scan → world
                              └ scenes: waiting · opening · explore · search · blackout · cinematic
                                          opening ─ story machine (one state per beat)
                                          search ── hunt machine (one state per fork)
                                          blackout ─ fight machine
beside them: the watcher's machine (ticks only in live scenes); the camera's machine in the viewport
```

- Only the director starts and stops scenes, so two can never run at once.
- What is on screen and which clocks run are data on the scene, not flags in the UI.
- One clock drives the game, through the machines.

**Messages:** a **command** is an instruction with exactly one handler that may refuse it
(`scene.search`, `world.travel`, `shell.run`). An **event** is a fact in the past or
present tense that any number may hear (`world.arrived`, `scene.changed`). Parts of the
experience talk through these; the pure rule objects stay unaware of the buses.

The two simulations keep their own internals until phase 2.

- **Done when:** the old unused state machine is gone; scenes, story, search, fight,
  watcher and camera run on the base machine; tests show that no two scenes run at once
  and that every scene has a way back to exploring; planted bugs are caught; and a full
  visit is played in a browser.

**First pass 2026-12-01** gave the base machine, the director and the buses, with the other
machines used mainly as guards. **Second pass, same day**, after the owner asked for the
rules to live in the states and for real nesting:

| Item                                                                   | Status                                                                    |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Rules in the states: opening, search, fight, Watcher, camera           | Done                                                                      |
| Opening, search and fight as true children of their scenes             | Done: scenes start, stop and pass time to them                            |
| One shared eye-sweep machine                                           | Done: nested in the approach's cover and in each fork                     |
| Watcher: challenge a child of `locked`; ghost a machine beside         | Done                                                                      |
| Camera approach stance; 3D world lifecycle; world-up; scan and overlay | Done                                                                      |
| Commands with replies for actions within a scene                       | Done: `watcher.*`, `opening.input`, `search.*`, `fight.*`, `rewards.take` |
| Tests, planted bugs                                                    | Done: 1007 tests; 79 of 79 planted bugs caught                            |
| Browser visit                                                          | See the report that came with it                                          |

Not on the base machine, deliberately: the boot script's timing; the four waves inside the
fight (an index, each wave's own model is data); the drone and service outage timers; the
two simulations (phase 2). The director still calls its own parts directly for the clock
and for resetting a visit.

### Phase 0.6: packages by feature (owner's requirement, added 2026-12-01)

Layers `routes → app → features → engine → content → core`; each feature keeps its rules,
screens, 3D, messages and tests together and shows three entry points (rules, screens,
3D). Done before finishing the state machines, so that code is not moved twice.

- **Done when:** the move is its own commit; no wrong-way imports, no cycles between
  features, no reaching past an entry point, each checked by a test that planted
  violations turn red; and the usual checks, planted bugs and a browser visit pass, with
  `/resume` loading no 3D code.

### Phase 1: blueprint you can walk on paper (gate)

_Built 2026-12-01 in `src/lib/features/topology/`; awaiting the owner's approval of layout and section placement._

- City topology as data: regions, zones, wards, machines, services, links, buildings.
- The `map` view drawn from that data.
- Tests: every quorum spans three zones; every street matches a real dependency; every
  section's building is reachable; losing any one zone leaves each quorum a majority.
- **Done when:** the owner has looked at the map and approved layout and section placement.

### Phase 2: one engine

_Route chosen 2026-12-01 with the owner: a shared core, with the existing logic moved over. Built in `src/lib/features/system/`; status below._

- Join the two existing simulations, then add the new parts in this order: request path,
  database, cache, outbox, shedding, merges (B1, B2, B3).
- **Done when:** random-fault runs keep every check, each check has a planted bug that
  turns a test red, and a 40-minute healthy run raises no alert.

| Item                                                            | Status                                                                                                                                                                                                                                                                                                                                              |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| One clock, one network, one set of machine identities           | Done (`world.ts`, `network.ts`, machines from `topology`)                                                                                                                                                                                                                                                                                           |
| Consensus moved over                                            | Done (`raft.ts`, with its tests; the platform lab imports it)                                                                                                                                                                                                                                                                                       |
| Seeded random, hybrid clock moved over                          | Done (both labs import them)                                                                                                                                                                                                                                                                                                                        |
| Request path: timeouts, retries, backoff, breakers, rate limits | Done                                                                                                                                                                                                                                                                                                                                                |
| Database: single leader per shard, lag, failover, fencing       | Done (a Raft group per shard)                                                                                                                                                                                                                                                                                                                       |
| Cache: hot keys, stampedes                                      | Done                                                                                                                                                                                                                                                                                                                                                |
| Outbox between database and log                                 | Done                                                                                                                                                                                                                                                                                                                                                |
| Load shedding by priority                                       | Done                                                                                                                                                                                                                                                                                                                                                |
| Merges that keep concurrent writes (B1)                         | Done (`merge.ts`); the Blackout wave's mechanism is wired in phase 6                                                                                                                                                                                                                                                                                |
| B2: say what the lab's last-writer-wins costs, per kind of data | Done (stated in the lab's page and code); the lab itself moves in phase 7                                                                                                                                                                                                                                                                           |
| B3: coordinators on the consensus store                         | Done in the engine (leases with epochs); the lab still assumes reliable coordinators until phase 7                                                                                                                                                                                                                                                  |
| Replicated log, consumers, mirror, graph, dead letters, replay  | **Changed:** rebuilt on the engine, not moved: the log is one consensus group with logical partitions, not the lab's in-sync replicas                                                                                                                                                                                                               |
| Scheduler, controllers and node agents as services of the city  | Done (`services/agent.ts`, `orchestrator.ts`, `control.ts`): heartbeats, node lifecycle, a job controller and scheduler with epochs and fencing, cordon with a disruption check. **Simplified:** a job's work is a delay; what is real is placing it, fencing it and losing its machine. The lab's rollout, drain and autoscaler are not moved over |
| Shard rebalancing                                               | Done (`services/rebalance.ts`, the ledger's move steps): 12 slots, freeze, hand off with write ids, release; callers told "moved". **Simplified:** one move at a time, slots never split                                                                                                                                                            |
| Every check has a planted bug that turns a test red             | Done (41 for the engine)                                                                                                                                                                                                                                                                                                                            |
| Random-fault runs keep every check                              | Done (12 seeds of 110 simulated seconds, kills, zone losses and cuts, slow machines, bridge cuts)                                                                                                                                                                                                                                                   |
| A 40-minute healthy run raises no alert                         | Done (`quiet.test.ts`)                                                                                                                                                                                                                                                                                                                              |
| A `man` page for what the model simplifies                      | Done (`man fail`, `cordon`, `rebalance`, `slots`, `jobs` in `shell-fs.ts`)                                                                                                                                                                                                                                                                          |

### Phase 3: the city, first slice (gate)

_Built 2026-12-01 in `src/lib/features/city/` (`plan.ts`, `metropolis.ts`, `walker.ts`); status after the list below. Owner's judgement and a non-engineer's walk still to come._

- Replaces the tower hub, the street scenes and the old search routes.
- Whole city greyboxed; Edge, Service Row and Ledger Quarter finished.
- Camera stops, cover to cover along links, directional signal pulse, drones and the eye.
- Everything shown is driven by the engine; killing something changes the city.
- Desktop and phone framing for every stop from the start; only nearby wards are drawn.
- **Done when:** 60 fps on the test GPU, captures of every stop at both sizes, and one
  non-engineer has walked it unaided. The owner judges whether it reads as a city and a
  system.

| Item                                                         | Status                                                                                                                                                                                                                 |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Replace the tower hub                                        | Done (`CityRealm`; the old hub, rock, sea and weather deleted, their shaders left unused)                                                                                                                              |
| Replace the street scenes and the old search routes          | Done (A2): the search walks the city's wards to the building that holds the section; the five street realms are deleted                                                                                                |
| Whole city greyboxed                                         | Done: every ward, machine, street, canal and the bridge; the west region is seen, not entered                                                                                                                          |
| Edge, Service Row and Ledger Quarter finished                | **Changed:** all wards are drawn to the same greybox standard; none has had a finishing pass                                                                                                                           |
| Camera stops, cover to cover along links                     | Done (`go`, one ward at a time, only along a street)                                                                                                                                                                   |
| Directional signal pulse (A7)                                | Done: `listen` names the compass direction, and the pulses on that street throb (`CityRealm.signal`)                                                                                                                   |
| Drones and the eye                                           | Done: drones fly over the wards; the Watcher's own eye hangs in the sky (the old tower eye is gone)                                                                                                                    |
| Everything shown is driven by the engine; killing changes it | Done (`fail`, `repair`: machines, zones, the bridge; leaders move)                                                                                                                                                     |
| Desktop and phone framing for every stop                     | Done for 1600x900 and 390x780 (captures taken). Only nearby wards are drawn: done for lamps, beacons and pulses (within 2 streets of the camera, `wardsNear`); the megaliths, skyways and cover are still always drawn |
| 60 fps on the test GPU                                       | Done on the RTX 4080 (60.3 fps, both sizes)                                                                                                                                                                            |
| A non-engineer has walked it unaided; the owner judges       | **Not done:** needs people                                                                                                                                                                                             |

### Art direction (owner, 2026-12-02): one living lattice

Decided with the owner; to be built after phase 3's finishing pass, city first, the places after the owner approves the look.

- One voxel language, the ocean's: a single uniform cell size, one thin-instanced mesh per **skin** (a shader), so a handful of draw calls instead of the dozens of per-building fields.
- No noisy per-voxel variation; smooth colour and size. Everything looks alive: flows, sways and drifts in the vertex stage, in the manner of `ocean-wave.wgsl`.
- Organic, not rigid, and 4D-like rather than physically real: tendrils, spires that rise into cloud with no visible top, floating masses.
- No voxel text: words are the Svelte labels.
- Per-machine state (dead, slow, leader) must still show, through per-instance data, never by rebuilding meshes.
- The phase 3 finishing pass (Edge, Service Row, Ledger Quarter) is folded into this: each ward gets its own silhouette as part of the restyle (owner's choice, 2026-12-02, after seeing captures where every ward looked alike).

**Status (2026-12-02, phase 3.5, in progress):** every ward is now in the lattice, **the tower included** (its megalith, `towerSdf` and every ward's old megalith shape are deleted; `citadel.ts` keeps only the rock and the shoreline); the Watcher's tower eye is now **drawn by the Watcher** (`HostEye.drawn`) in front of the tower, not built into stone; the tower's camera stops moved to the north-west over open water, and a test keeps every stop clear of every cell. **Owner direction, same day:** the five section doors should be 4D-like **portals**, each a unique structure, and travel through one should be a cinematic where the world chaotically unbuilds and rebuilds into the new realm. **Doors built (same day):** the five section buildings are five unique lattice portals (`features/city/portals.ts`: iris, interlocked rings, archive gate, node graph, arch), each a frame and a rippling mouth in the colour of its place, brightening as it is reached for; the section buildings' old bay panels are gone. **Transition (first version, replaced the same day by the warp gate below):** going through a door between the city and a place (and back) takes ~2.9 s: the camera is carried through the door's mouth while the world comes undone round it (`chaos` chunk: one smooth field swirls every lattice cell and field voxel into the door, swells it and gives it out), a short wall flash covers the swap, and the new realm is made again from the same chaos (`Realm.chaos`, `PORTAL_TIMING` in `engine/scene/transition.ts`). Other jumps (opening, safehouse, anywhere not both hub/place) keep the old lunge and wipe. **Pods built (same day):** the 42 machines that are not doors are lattice pods (`features/city/pods.ts`: a seed-shaped shell, a lit heart and a stalk to the spire) with their own shader (`pods`), all in one mesh; each machine's state (running, slow, cordoned, out of the fleet's sight, dead) is a vec4 in a storage buffer the shader reads by the pod's seed (`LatticeSkin.states` / `setStates`), eased on the CPU, never rebuilt; the old bay panels are deleted. Verified in a capture (dead dark, cordoned barred) and 60.2 fps at both sizes. **Rest of the art (same day):** the cloud layer is gone, replaced by 20 great hollow masses adrift above the spires; the teal skyways are lattice ways (`features/city/streets.ts`: road, canal pipe, bridge span, one skin each so a street with an end gone or the cut bridge goes dark alone); leaders wear lattice crowns (read from the same storage table, two vec4s a machine); the opening's wreckage is lattice cells (`coverCells`), drawn only near the harbour; the camera stops are lower, looking up; the swap of the portal trip leaves dust, not a void; a tap or Escape cuts a trip through a door short, and reduced motion makes it an ordinary jump. Still old: the traffic pulses (phase 4 ties them to real requests) and the places' realms (held). **Not done yet (earlier note, now partly out of date):** the slow look was not captured (no shell word slows a machine); **judged from still frames only (about 0.4 s of empty void at the swap is the weakest part); the places are still the old voxel look and arrive in it; reduced-motion and `skip` for the cinematic are not special-cased; machine bays as lattice pods with per-machine state; skyways as tendrils; opening cover as lattice; camera scale pass; clouds (still big cubes, held) and the places' realms (held).

**Warp gate (same day, replaces the first transition at the owner's request):** a trip through a door is a ~4.2 s warp gate (`PORTAL_TIMING`/`TRIP` in `engine/scene/transition.ts`, the tunnel in `engine/scene/wormhole.ts` and `wormhole.*.wgsl`). Going in, the camera is carried to the door while the city breaks apart toward it; a wormhole of rings forms round the camera, each ring building and breaking in its own time, with lightning across it, streaming faster and faster; a light at the far end comes on and swells until it fills the view (a white flash), and the new place is made again from the same chaos as the light recedes. Coming out, the place breaks apart and is thrown away from the camera (`chaosPush`), then the camera falls tumbling through the same tunnel to the city's door. A tap or Escape skips to the end; reduced motion makes it an ordinary jump. Verified in real captures (both directions, a frame every ~0.1 s); **sound added the same day** (`features/audio/warp.ts`: a pure list of cues for the charge or the cracks, the wind, the drive, lightning, the rising light, the boom as the light fills the view and the shimmer after, synthesised like everything else and timed to `TRIP`; a trip cut short fades it; rendered offline in a real browser: no NaN, peak 0.88, the boom the loudest moment at the cut, about five times the bed) but **not heard by a person**; **not judged by the owner**.

**Warp gate, revised (same day, after the owner's second look):** (1) the world no longer swirls away: **every block flies off on its own** (its own launch in a wave from the focus, its own way, faster and faster, shrinking to nothing; drawn toward the door going in, thrown away from the camera coming out), and it is all gone in 0.8 s, the sea and rock included; (2) the old realm is **put away entirely** once it is gone and the new one is shown only when the light fills the view, so nothing of either world (rock, sea, drones, beams) clips through the tunnel, which now forms only after; (3) the **arrival sound** is rebuilt: the build-up is cut a breath before the hit, then everything lands at once (a sub that falls through the floor, a body, a low and a bright crash, a swelling power chord, a high voice, a struck bell, a second hit as the echo returns). Offline render: no bad samples, arrival about three times the level of the build-up and held for half a second. Still judged from stills and numbers only.

### Phase 3R: the hub as a third-person adventure (owner, 2026-12-02; replaces the ward-stop camera)

**Owner's decisions.** The journey through the hub changes drastically. You are a character, seen **in third person**, who **traverses the city**. **Typing is the only way to move** (no arrow keys, no joystick), like a point-and-click adventure: you name where to go and the character goes. **Quick-time events** come from **enemies and the Watcher**. This replaces the ward-to-ward camera stops (`plan.ts` `STOPS`, `walker.ts`, `go <ward>`, the walking half of the hunt). Kept as they are: the lattice city, the five doors and the warp gate, the pods, the system engine and everything it shows, the Watcher's rules, `cd` straight into a section, the terminal and the plain résumé.

**Rules that still hold (CLAUDE.md).** The terminal stays usable and the résumé is **never locked**: `cd <section>` always goes straight in; `skip` and `ghost` always work; a failed quick-time event costs signal or a step back and never access; touch and phones can play it.

#### 1. What the player sees and does

- A small hooded voxel avatar (the existing `figure.ts` look, rebuilt in the city's lattice cells, 2 units tall against spires hundreds tall), in the visitor's alias colour, with a walk cycle, an idle breath, a stop, a stumble when caught.
- The camera follows from behind and above on a spring, looking where the avatar is going; at rest at a landmark it lifts to a framed view of it (the old stops become **landmark views**), so doors, pods and the tower are still shown, but now you stand in front of them.
- You type: `go registry`, `go edge`, `go ledger-0b`, `go tower`, `go relay`, `look`, `look at the eye`, `stop`, `run`, `wait`, `enter` (at a door), plus the old `listen`, `hunt`, `take`, `cd`, `map`, `top`. Clicking a landmark, door or pod label types its `go` for you. Tab lists where you can go from here, with the walk's length in seconds in the hint line. `go` is interruptible: typing anything else changes what the avatar does next; a new `go` re-routes from where it stands.
- Walking is not fast-forwardable for the first visit (it is the experience) but `run` doubles the pace, and a visit already made can be repeated with `go` at running speed by default.

#### 2. The ground the avatar walks on (the nav graph, pure and tested)

- **Nodes** are named landmarks, from data we already have: each ward's plaza (on its rock shelf), each door's mouth (`doorMouth`), each machine pod's gangway end, the tower's foot, the quay, both ends of the bridge, the foot and head of each ramp. **Edges** are routes with a polyline in 3D (so height): plaza paths, ramps, the decks along every street/canal/bridge (`streets.ts` already has their line and height `SKYWAY`), gangways to pods.
- **Ramps.** Each ward's spire gets a stair of lattice cells (a tendril spiralling up it, the same cells as the rest, `Kind.Road`) from the plaza to the deck height of the streets that leave that ward (canals 70, streets 96, bridge 104). The city is 4D-like, not physically real: stairs may be a tendril that grew there. Doors hang at `y ≈ 22..` so their mouths are reached from a **gangway** off the plaza or a deck.
- `nav.ts` (pure): `routes(from, to)` by A* over the graph (cost = length ÷ speed), `describe(route)` for the hint line and the `look` text, `pointAt(route, distance)` for the follower, `exposure(route)` listing the stretches that are **exposed** (§4). Tests: every landmark reachable from every other; the west region stays seen-not-visited outside the Blackout (the bridge's far end is a gate); route lengths under a budget (the longest first-visit walk ≤ ~40 s at walking pace); clear of cells with the camera's offset (extend the existing "camera stands clear of every cell" test to the route polyline ± the follow offset).

#### 3. How it is built (state machines, buses, feature layout)

- `features/city/avatar.ts` — a state machine (`idle | walking | running | waiting | blocked | entering | stumbling | warping`) holding the route and distance along it; pure `step(dt)`; the camera rig and the renderer only read it. `features/city/follow-cam.ts` (pure): the spring and the landmark views. `engine/voxels/avatar.ts`: cells and the animator (a few hundred cells repacked each frame into a `LatticeSkin` via `setCells`, as the slot lots are). The **walker machine** and `STOPS` are deleted; `CityRealm.rig()` asks the follow rig.
- Commands/events (`features/city/messages.ts`): `city.go { to }` keeps its name and now answers `{ ok, said, seconds }` and starts the walk; new `city.stop`, `city.enter`, `city.look { at? }`; events `city.at { node }`, `city.walking { to, route }`, `city.arrived { node }`, `city.exposed { zone }`, `city.blocked { why }`. The hunt (`features/search`) drives the avatar with the same commands instead of the ward walker: the street you choose is a route; `listen` still points the compass and the pulse.
- Doors: arriving at a door's mouth waits; `enter` (or `cd <section>`) starts the warp gate with the avatar stepping in. `cd` from anywhere skips the walk (the avatar fades to the mouth and goes), so nothing is ever gated behind walking.

#### 4. Quick-time events (typed; from the Watcher and from enemies)

All reuse the Watcher's rule set (`features/watcher`: `Encounter`, `timeLimit`, `CHALLENGES`, signal integrity, `ghost`, no challenges on touch) and are triggered by the avatar's **position on the route**, not by `cd`.

- **The eye (Watcher).** Its beam sweeps across stretches of route (an _exposed_ zone, taken from the eye's own round, `features/stealth` `Sweep`). Walking into the sweep while the eye is searching raises a typed challenge; you can instead `stop` (freeze in cover) before the zone and wait for the eye to look away (the existing eye-gated walk, now spatial). Fail: signal damage, the avatar is knocked back to the last safe node.
- **Drones (enemy).** `flock.ts` drones patrol some routes; one that notices you swoops: type a short command before it arrives (`jam sensor`, `cut feed`, from `CHALLENGES`), or `hide` behind cover if a node offers it. Fail: damage and a stumble.
- **Sentries and a falling deck (enemies and the city itself, for the Blackout).** Chokepoint nodes may hold a sentry that asks for a typed bypass phrase (a quick, readable one). In the Blackout (phase 6) a deck going dark ahead of you is a typed `jump`/`grab`.
- Frequency and fairness: the existing `interceptChance` and `guaranteeEvery` rules decide how many per route; the first visit's guided path has a fixed, taught first one (the crew explains), none in the harbour. Phones: the prompt is also a tap button; reduced motion removes the timer (not the prompt). `ghost` turns every one off (the avatar just walks).
- Every event is a recoverable mistake with a stated cost; none locks a door or hides content.

**Status, step 1 (the slice) built the same day:** `features/city/nav.ts` (landmarks, ways, route finding, a clearance check against every cell), `avatar.ts` (a state machine: idle, walking, riding; a route follower; stop, strand and resume between landmarks; footfalls), `follow-cam.ts` (behind and above while it goes; off to the side with the place in frame while it waits; drawn in until nothing is in its way), `engine/voxels/avatar.ts` (the figure: five cells tall, hooded, a lit visor, a swinging walk, a crouch on a ride), typed `go`, `stop`, `run [place]`, `enter` with Tab completion, a footfall sound. **What is walkable:** the harbour, Edge and Service Row, and the doors of Edge and Service Row, on the low walkway, a ride up a tendril round Edge's spire, the high deck, a ride down, and a ride to each door's threshold; every other ward carries you (no ways yet). Walking time: harbour to Edge about 15 s, Edge to Service Row about 20 s. Captured at 1600x900 and 390x780 (the walk, the deck, the ride, waiting at a door); 60.2 fps. **Not done in the slice:** the old `STOPS` and `walker.ts` are still there (walker kept in step on arrival), pods have no gangways, no quick-time events, the hunt still moves ward to ward by its own rules and calls `city.go`, the Blackout and rewards are not on it yet. **For the owner to judge:** the pace, the camera, and whether the ride up the tendril feels right.

#### 5. Build order (each ends green, captured at both sizes, and judged by the owner before the next)

1. **Slice (judge first).** Avatar, follow camera, nav graph for the harbour → Edge → Service Row route including one stair-ramp and the deck, typed `go` with Tab hints, landmark views, footstep and deck sounds; no quick-time yet; the old walker still present behind a flag. Captures of the walk; fps.
2. **The whole city.** All wards, ramps, decks, gangways, the tower foot and the quay; `walker.ts` and the stops deleted; the hunt, `listen`, `look`, `map` (your dot moves), `top` follow the avatar; doors and `enter`; phones.
3. **Quick-time events.** Exposure zones from the eye's round, patrolling drones, the typed prompts and failure rules, `stop`/`hide`, touch buttons, `ghost`, sounds, the crew's teaching of the first one.
4. **Fit the rest.** Phase 5 (rewards and crew dialogue) and phase 6 (the Blackout) re-planned on the avatar, with this phase's findings; the Blackout's faults become things you walk through and fix.
5. **Close.** Tests (nav, avatar machine, rig, exposure), planted bugs for each rule, docs, a non-engineer's walk.

#### 6. Not decided yet, and my assumptions

- **Pace.** Assumed ~14 units/s walking, ~28 running, so Edge → Service Row takes ~15–20 s including the ramps; to be tuned on the slice by feel.
- **Camera on phones.** Assumed the same follow rig with a higher, wider framing; the terminal covers the lower part, so the avatar is kept in the upper half.
- **Where the Blackout's fights happen.** Assumed on the same routes, with decks failing; decided in step 4.
- **Water.** Dropped (a typo): no water enemy.

**Done when:** one full first-visit run, from the harbour to a section's door and through it, is captured at both sizes with typing as the only movement, one quick-time event from the eye and one from a drone are survivable and recoverable, `cd`/`skip`/`ghost` work at every step, fps holds, mutations all caught, and a non-engineer has walked it unaided; the owner judges whether it feels like an adventure.

### Phase 4: the whole living city

**Status (2026-12-02, built; not judged by the owner):** the engine watches itself (`features/system/telemetry.ts`: messages a second between wards and into each machine, refusals, and the hop-by-hop path of a traced request; each agent's last heartbeat; each job's progress) and the city shows it. Pods flash with their machine's own heartbeat, glow with its load, ring with its job as the work fills it, and wear a crown when it leads. Streets and canals brighten with the traffic on them (`wayPower`, `pulseHeat`), flare on refusals and heat with a canal's backlog; a dead end or the cut bridge goes dark. The 12 slots of keys are lots in front of the Ledger Quarter, in their shard's colour, that rise and cross between the columns as a move runs (`slots.ts`). The west pod uneasy while the mirror is behind. The Watcher's eye glances toward the ward doing worst. New shell words `top`, `logs [machine]`, `trace` (real, with `man`); `map` now shows each machine's health live. **Not done / changed:** there is no rain in the city to turn down (the old weather went with the hub); `logs` is the engine's own event log, not per-service logs; hot keys show only as load on the cache pods (no per-key marker); dead letters and the log's partitions are shown only as canal heat, not as barges; the Tower shows leader and crown but not terms or leases (`top` names the control leader only); the table-row captures exist for kill, cordon, failover (crown moves), a move of slots, canal load, the cut bridge and the map, taken at 1600x900 only; phone-size captures and a non-engineer's walk are still to do.

- Cache Market, Canals, Derived Yards, the Tower and the west region.
- Scheduling, failover, lag, hot keys, backlog and partitions all visible; one heartbeat
  and the eye's gaze tied to system state; rain and noise turned down so signals read.
- `trace`, `top`, `logs`, `map`.
- **Done when:** each row of the meaning table has a capture of it happening.

### Phase 5: the journey

_Owner, 2026-12-02: to be re-planned on the third-person hub (phase 3R, build order step 4). The items below stand as the content to carry over._

- Section buildings as doors into the existing interiors.
- A reward at the end of a section: earned after finishing something inside it, with a
  one-press skip so the résumé is never gated.
- Crew dialogue for each ward, reward and the fight; the opening ends in the city.
- **Done when:** one full run from "Hack in" to the Tower, captured, with `skip` and `cd`
  working at every step.

### Phase 6: the Blackout, in the city (gate)

_Owner, 2026-12-02: to be re-planned on the third-person hub (phase 3R): the faults are things the avatar walks through and fixes._

- The four waves become fault scripts on the engine, played on the real city in 3D: wards
  go dark, canals back up, the bridge breaks, the eye grows as the system fails.
- Actions are applied to places. Each reward changes what you can **do** as in the table;
  every wave stays winnable with none.
- Climb into the Tower for the last wave and a distinct ending: the control plane is taken
  back and the city lights up ward by ward. Then the incident review and contact.
- Skipping jokes kept. Own music and effects.
- The old blackout model and flat city drawing are deleted.
- **Done when:** every wave is won in a browser both fully equipped and with nothing, each
  tempting mistake is shown to behave as stated, and a non-engineer can say afterwards why
  their mistakes failed.

### Phase 7: the résumé lab on the same engine

- Both lab panels become views of the one engine; the two old simulations are removed.
- `/resume` still never loads 3D code, works without JavaScript and prints correctly.
- **Done when:** the old lab's tests pass or have equivalents, with captures and printout.

### Phase 8: every screen and sense

- C6 to C9: phones at 390x780 and 375x667, a weaker GPU (and a stated message without
  WebGPU), reduced motion, keyboard-only play, listening to the audio, load time.
- **Done when:** a checklist of every scene on every setting is filled in with captures.

### Phase 9: truth and release

- Two non-engineers and one engineer play it; fix what they trip on.
- Owner confirms C10 and C11, chooses a host (C12). Publishing happens only on request.

## 5. Size and risk

This is the largest change so far: several long working sessions. The riskiest parts:

- **Joining the simulations (phase 2).** They have separate clocks and networks. If
  joining costs more than rebuilding on a shared core, that is raised before choosing.
- **One big 3D city (phases 3, 4).** Voxel count and legibility. Zones of the city are
  drawn only when near; the slice in phase 3 tests this early.
- **Too clever for a recruiter.** Gates in phases 3 and 6 test with real people. `cd` and
  `/resume` remain the quick way.

## 6. Decisions (owner approved all, 2026-12-01)

1. **Section placement:** as in the table above.
2. **Route:** guided first visit, free afterwards.
3. **West region:** seen across the water and entered only during the Blackout.
4. **Résumé lab:** moves onto the shared engine in phase 7.
