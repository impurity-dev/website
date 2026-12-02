# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

Package manager is **pnpm** (pinned via `packageManager` in `package.json`). Do not use bun/npm.

```sh
pnpm dev                 # Vite dev server (port 5173)
pnpm build               # production build
pnpm check               # svelte-kit sync + svelte-check (TypeScript)
pnpm lint                # prettier --check + eslint
pnpm format              # prettier --write
pnpm test                # vitest --run (all tests once)
pnpm test:unit           # vitest watch mode
pnpm test:mutations      # plant bugs in a copy; every one must turn a test red

pnpm vitest --run src/lib/features/terminal/terminal.test.ts   # single file
pnpm vitest --run -t "EventBus"                                  # by test name
```

Vitest config lives in `vite.config.ts` with two projects: `server` (Node env, `src/**/*.{test,spec}.ts`) and `client` (`*.svelte.{test,spec}.ts`). Global settings: `expect.requireAssertions: true` (every test must assert), `clearMocks`, `unstubGlobals`, `unstubEnvs`.

## Architecture

Work on the city redesign follows `docs/PLAN.md`: don't drop, swap or postpone an item in it without asking the owner first.

### Layout of `src/lib` (by feature; `architecture.test.ts` enforces it)

`routes → app → features → engine → content → core`: a layer uses itself and what is to its right.

- `core/` — the state machine, both buses and their narrow channel types, logging.
- `content/` — the résumé's words (JSON), their checks, locations, the virtual file system, the font's glyphs.
- `engine/` — shared 3D: cameras, shaders, voxels, effects, what a realm is. Knows no feature.
- `features/` — `identity`, `terminal` (the shared shell), `watcher` (rules, HUD, eye, drones), `stealth` (the eye's round, shared), `opening`, `search`, `rewards`, `blackout`, `city` (today's hub), `places` (the five sections), `topology` (the city as a system, as data, and the `map` view), `system` (the one engine the city runs on), `resume`, `simulations/{platform,pipeline,viz}`, `audio`. Rules, screens, 3D, messages and tests of a feature live together.
- `app/` — what joins features: the director, scenes, clock, the whole message catalogue, sound direction, the game's terminal (`Terminal.svelte`, `game-commands.ts`), the world (`app/world/`) and startup screens.

Rules: features never import `app` (pass things in: panels get `frames`, the résumé gets `onenter` from its route) and never depend on each other in a circle. From outside a feature import only its entry points: `$lib/features/x` (rules and data; no screens, no 3D), `x/ui` (screens; no 3D) or `x/world` (anything needing Babylon), and list a name there only when someone outside needs it. Inside a feature, import files directly. Each part declares its own messages (`engine/messages.ts`, a feature's `messages.ts`) and takes `Listens`/`Sends` of only what it uses; `app/messages.ts` combines them.

SvelteKit (Svelte 5 runes, Tailwind v4 with a custom `hacker-*` theme in `src/routes/layout.css`) single-page app styled as a retro terminal, with a 3D WebGPU viewport.

### Two ways in

`/` asks which version to see on every fresh load (`app/screens/Chooser.svelte`, shown while the app machine is in `chooser`). Choosing the terminal always starts from the boot sequence; only coming back from `/resume` within the same visit carries on (the machine lives in memory). Don't let saved state decide the first screen: the server can't see it, so the chooser would flash and vanish. Pages outside the game enter with `app/enter.ts`, which loads the game's code only on request; `/resume` must not import `$lib/app` statically.

`/resume` is the plain résumé (`features/resume/ResumePage.svelte`, prerendered, shareable, printable; check the printout after layout changes). It must work in any browser and without JavaScript, so it never imports the Babylon code; It is styled as a hacker's dossier (monospace, square 1px borders, each block headed by the shell command that would print it; no gradients, glass or pill chips). Lead with distributed systems: the owner is a distributed applications expert. It renders the same `RESUME` as the terminal version, plus `metrics.json`; `distributed.json` claims must stay traceable to the jobs.

**Leaving by command asks first:** `resume` or `cd ~/resume` (game → plain page) and `hack` or `cd ~/hack` (plain page → game; each refused in the version you are already in, and completed by Tab) put a `[y/N]` question (`features/terminal/confirm.ts`, one `Confirm` shared by the commands and the `TerminalManager`) and go only on `y`/`yes`; any other line drops the question and runs as a command. Use it for any command that takes the visitor somewhere else.

**The résumé has the same terminal** (`ResumeTerminal.svelte`): `resume-commands.ts` reuses the file system commands, where `cd`/`cat` scroll to elements marked `data-path` (`navigate.ts`), and adds the cluster commands. Mark any new résumé block with the path it stands for.

**The lab** (`features/resume/lab.ts`) holds two live sims on the résumé, the event pipeline (shown first) and the platform orchestrator; only the one in front is on the page. The terminal's sim commands drive it, and arguments that only the other understands bring that one forward. `lab-facts.ts` feeds the terminal's top bar. Both share `features/simulations/viz/`: `runner.ts` (real-time pacing), `scenario.ts`, `chart.ts`, `sim.css`, and `wires.ts`, which defines each connection's curve once, for drawing the line and placing the traffic on it, so messages can't leave their lines.

**The pipeline sim** (`features/simulations/pipeline/`, drawn by `Pipeline.svelte`) is two regions, each with producers and outboxes, a replicated partitioned log (in-sync replicas, high watermark), a consumer group (at least once, retries, dead letters), a graph replica (last-writer-wins on hybrid logical clocks, alerts applied once by id) and a mirror across regions. `system.ts` runs it, `safety.ts` checks its promises live, `pipeline.test.ts` covers rules, scenarios and random faults. The partition-leadership and consumer-group coordinators are assumed reliable. Consumers have limited capacity: the default 5 events/s per service is healthy, while sustained rates of about 7 and up miss the SLO, and from 8 the backlog keeps growing. Those alerts are real, so don't hide them. The page says so from the backlog itself (`Pipeline.saturated`), never from the dial.

**To prove the tests can fail, run `pnpm test:mutations`** (`scripts/mutate.mjs`, bugs listed in `scripts/mutations.mjs`; add some with every new rule, and update a pattern when the code it names changes). It plants each bug in a temporary copy, never the working tree: an interrupted run once left one behind. Keep it that way, and never run pnpm in a copy that links the real `node_modules`: that appears to make pnpm reinstall it.

**The engine** (`features/system/`, phase 2 of `docs/PLAN.md`) is the city running as a real system: every machine of `topology` (47) on one clock (`world.ts`, 10 ms steps) and one network (`network.ts`: slower between zones, far slower between regions, zone isolation, a cuttable bridge, slow machines, loss), each running the service it is. Pure and seeded; `new City(seed)` runs it, `city.run(ms)` advances it, faults are `world.kill/killZone/isolate/cutBridge/slow/repair`. Clients arrive at the edge from `workload.ts`. Request path: `ingress` (token bucket per priority, retry on another gateway) → `gateway` (timeouts, retries with full-jitter backoff under the **same id**, circuit breaker per instance, shedding by priority) → `platform` → `cache` (one flight per key, jittered lifetimes, old answer served and marked when the ledger is out of reach) → `ledger` (3 shards, each a Raft group across the three zones: majority commit, failover, the term is the fence; each write lands in an outbox in the same step, relayed to the log at least once with checkpoints). `log` is one Raft group with three logical partitions (**a simplification: real partitions have their own leaders**). `control` is a Raft group holding **leases with epochs**; `services/pump.ts` (consumers, and the relay across the bridge) holds a lease per partition and presents its epoch with every batch, and `derived.ts` (graph, search, batch, the mirror) refuses a lower epoch, refuses gaps, and says where it needs to go on from, so a store that lost its memory is replayed from the log. Malformed records are retried, then set aside as dead letters. `merge.ts` says what each kind of data does with concurrent writes: `register` (last writer wins: **the loser is gone**, fine only for readings), `set` (add wins), `counter`, `document` (siblings kept); stores merge the key's whole state (`LedgerEvent.datum`), so order and repeats cannot matter. `safety.ts` checks the promises live (one leader per term, committed stays, acknowledged writes durable, one lease holder per epoch, stale holders fenced, applied once, in order, shedding in order, no add or count lost); `alerts.ts` is what would wake someone, and a healthy run raises none (`quiet.test.ts` runs 40 minutes; it is slow, so mutation lists leave it out). Messages must keep a write's id on every try. The two lab sims still run on their own until phase 7 (they share only `raft.ts`, `random.ts` and `clock.ts`). **Orchestration** (`services/agent.ts`, `orchestrator.ts`, all state committed in the control plane's log): a node agent beside every machine (a second actor, `world.attach`; it may turn requests away first, `intercept`) sends heartbeats and obeys the leader's orders; the node lifecycle controller marks a machine NotReady after 5 s of silence (a new leader judges nothing for 5 s, and nothing when most of the fleet looks silent); a job controller makes a job every 20 s and the scheduler places it on the Ready worker with least to do under a new epoch each time, so a machine that lost it and finishes it is fenced. `cordon`/`uncordon` take a stateless machine out of service, refused if no other instance would serve. A job's work is only a delay: say so. **Rebalancing** (`services/rebalance.ts`, the ledger's `move` steps): keys fall into 12 slots (`slotOf`), slots live on shards; a move is freeze (the shard stops taking writes to it, in its own log), handoff (data and the ids of the writes it took go to the other shard's log, merged) and release (the old shard drops it and remembers where it went), driven by the control leader step by step, each safe to ask again; callers are told `moved` with the shard to try, and writes to a slot in the middle are told `busy`, never lost. Invariant `one-owner` (a slot is served by one shard). One move at a time; slots never split. Shell: `cordon`, `uncordon`, `rebalance [slot shard]`, `slots`, `jobs`. **Not built yet:** the lab's rollout, drain and autoscaler as services of the city.

**The cluster sim** (`features/simulations/platform/`) is a container orchestrator modelled on Kubernetes. **Never name that product, its tools or `etcd` in the sim's UI or output** (a test checks). All pure and seeded: `raft.ts` (the state store: pre-vote, check-quorum, current-term commit), `state.ts` (the replicated state machine; commands carry preconditions and lease fences), `controllers.ts` (level-triggered scheduler, node lifecycle, rollout, drain, autoscaler), `agent.ts` (per-machine runtime), `cluster.ts` (network, control-plane hosts with stale-capable caches, ingress, faults), `safety.ts` (invariants checked live), `scenarios.ts`, `session.ts` (shared by `Cluster.svelte` and the terminal). Correctness is the point, the owner's expertise is on show: `raft.test.ts` has a test per Raft rule and `sim.test.ts` random-fault runs. A passing suite proves little unless it can fail, so after changing rules, plant the bug (drop the fence, forget the vote, allow a stale agent sync) and confirm a test goes red.

**The visitor in the hub** (phase 3R): a small hooded figure (`engine/voxels/avatar.ts`, a lattice skin repacked each frame) that goes where it is told by typing: `go <place>` (any ward or door name; Tab lists them), `stop`, `run [place]`, `enter` at a door. `features/city/nav.ts` is the pure map (landmarks, ways of walk/deck/ride legs, `route`, `pointAt`, and `clear` to keep ways off every cell); `avatar.ts` is its state machine; `follow-cam.ts` frames it (the camera aims low to lift the scene above the terminal). Wards outside the slice (`WALKABLE`) are reached by being carried (`body.place`). `cd <section>` still goes straight in from anywhere.

**Watching the city** (`features/system/telemetry.ts`, phase 4): the network tells a `Telemetry` of every message sent; it keeps rates between wards and into machines and the hops of a request marked with a `trace` name (set at the edge by `city.trace()`, carried on `req`, kept by the cache). Shell: `top`, `logs [machine]`, `trace`; `map` shows each machine's health live (`Live.health()`). In the city the same facts drive the pods (a storage buffer of two vec4s each: power/slow/cordoned/unheard, then leads/heartbeat/job/load), the ways and pulses, and the slot lots.

**Terminal** (`features/terminal/TerminalView.svelte`) is the shared look and handling: log, prompt, history, completion, faint inline suggestions with a hint line (`hints.ts`), and top-bar `meta` facts (most important first; narrow screens keep only the first). Each user of it supplies commands, hints and facts.

### App flow

`src/routes/+page.svelte` draws what the experience says: `$experience.app` (`chooser` → `boot` → `scan` → `world`; `scan` runs the identity check that assigns the visitor's alias, there is no username/password) and, in the world, the current scene's entry in `SCENES`. In the world, `Interactive.svelte` renders the `Viewport` full-screen (dynamically imported, client-only) with the `Terminal` docked over its bottom edge.

### Machines and the director

Everything with stages runs on one base class, `lib/core/machine.ts`: each state lists where it may go (anything else throws), has handlers for the events it understands (the rules live there, not in `if`s on a field), may have a child started on entry and stopped on exit, and a move or event raised mid-move waits. Parents _offer_ events to a child first; a child in the middle of its own move refuses, so the parent handles them (that is how a child reports its end: handlers re-check the world, see `searchOver`). Stopping a machine counts as a change to its first state. Don't track a stage in loose flags or add another kind of machine. Plain values (signal, darkness, timers, what has been collected) stay plain data. Still outside it: the boot script's timing, the waves inside the fight (an index), the drone and service outage timers (ticked by the renderer), the two simulations (`docs/PLAN.md` phase 2).

`lib/app/director.ts` is the machine of machines: app → scenes (`waiting`, `opening`, `explore`, `search`, `blackout`, `cinematic`). Each scene's own machine is its **child**, so the stack is real (`experience.app.path()`): `app:world → scenes:search → search:fork1 → sweep:clear`, `scenes:opening → story:approach → cover:cover2 → sweep`, `scenes:blackout → fight:fight`. Opening = `Story.steps` (a state per beat, the approach's stretches of cover inside it, the crew's tips a separate small machine), search = `Hunt.stages` (a state per fork), fight = `Blackout.phases`; the eye's round is the shared `Sweep` (`features/stealth`). Time reaches whatever is running by being passed down (`tick`); the Watcher and the crew's tips get it in `waiting` and `explore` only. The Watcher is three machines: its round (`phases`, with the challenge `trial` as a child of `locked`) and `presence` (ghost) beside it. Beside the director too: the camera (`EntryController.mode`, with the approach `stance` inside `resting`), the 3D world's `Lifecycle`, whether the world is up (`world`), the identity scan (`scans`, and the overlay's `phases`). **Only the director starts or stops a scene**; ask with a `scene.*` command. A scene's machine may end by itself (skip, door found, leave) and the director follows. What is on screen in a scene is data in `scenes.ts`; never recompute it from flags in a component. **One clock** (`clock.ts` → `experience.tick`) stops during an identity scan; components must not tick game objects (meters read the `frames` store). `createExperience` takes its parts, so tests build a fresh one.

The site is a voxel cyberpunk-dystopia rendering of the owner's resume. The **terminal is the primary UI and must always stay accessible**: it is collapsible (header click, `` ` ``, `Esc`) but only the output log folds away — the prompt line is never hidden. It starts collapsed. Colour themes live in `features/terminal/themes.ts` (`theme` command). The top bar's last fact is the frames a second the browser is drawing (`features/terminal/fps.ts`, counted in `app/Terminal.svelte` with `requestAnimationFrame`; narrow screens keep only the first fact).

Anything that needs to "verify identity" calls `verifyIdentity(alias?)` (`features/identity/verify.ts`), which shows the shared camera-flash scan (`IdentityScan.svelte`, mounted once in `+page.svelte`). The capture is simulated; never access a real camera.

### The Watcher (hide-from-the-eye game)

`features/watcher/` holds the rules as pure TypeScript (`watcher.ts`, tuning in `rules.ts`): idle sightings (harmless), timed typing challenges that intercept some `cd` trips, and "signal integrity". At zero the visitor is traced: `verifyIdentity()` assigns a new alias and they return to the hub. The singleton in `store.ts` is ticked by `WatcherOverlay.svelte` (paused during scans and the arrival); `Hud.svelte` (top right) shows alias, signal and a portrait whose look follows `hudStatus` (`status.ts`), sharing `features/identity/Portrait.svelte` with the scan (geometry in `portrait.ts`, left half mirrored); the terminal calls `travel()` **before** sending `world.travel`, shows `Challenge.svelte`, and routes input to `answer()` while an encounter is open. The viewport only reads `watcher.snapshot()`. This is a resume site: **the game must never lock content** — failed trips still arrive, `ghost` switches challenges and damage off (also typed mid-challenge), and touch devices are never challenged.

In the world, `features/watcher/eye.ts` draws the eye (shader `watcher`; `eye-mood.ts` and `engine/scene/framing.ts` are pure). It hangs camera-relative in any realm; the hub instead drives the cathedral's own eye (`Realm.hostEye` / `watch`) and only adds the beam. An open encounter slows the jump just before the wipe (`advanceElapsed`).

### The search and the Blackout

**The search** (`features/search/`): each section lives in a building of the city (`topology` `BUILDINGS`), and the first visit is a search for it, ward to ward along the real streets (`districts.ts` names the building and its ward, `hunt.ts` pure rules reusing the opening's sweep, `direct.ts` plays it into the city with `city.go`, `HuntPanel.svelte`). The crew says what the building is for, never where; `listen` says which way the signal comes from (the first street of the shortest way, `wayTo`/`compass` in `topology`) and the pulses on that street throb (`CityRealm.signal`). Walking is eye-gated (`walk <ward>`, and `go` while searching is the same), a street off the way costs only the walk back, and standing in the building's ward already ends it at once. A first click on a section building starts the search; **`cd` must always go straight in**. In a destination, `take` collects its reward (`features/rewards/collection.ts`, per visit; `Collection.svelte`). The five old street scenes are gone.

**The Blackout** (`features/blackout/`) is the last fight, opened any time with `blackout`: four waves in `waves.ts` (cascading failure, overload, region split, poison messages), run by the pure `game.ts`. It is its own small model, not the résumé's pipeline sim. Rules to keep: every tempting mistake behaves as in real life and is recoverable; hints only name available actions; no reward is needed to win (missing ones get joke substitutes and a friendly jibe, since the reader may be a recruiter); the platform is invented, never presented as an employer's system or incident. Reward evidence (`features/rewards/rewards.ts`) is selected from the résumé content, never written there. `game.test.ts` plays every wave; every action must stay reachable on a 375×667 screen.

New shell words for either (`app/game-commands.ts`) also go in the opening's `BLOCKED` or `HARMLESS` list.

### The opening

After the identity scan comes the tutorial (`features/opening/`): seen by the eye out on the water, saved by a crew (VESPER, ORIN), briefed in their safehouse (`safehouse.ts`, a `safe` realm with no eye or drones; `HIDEOUT` is not a `cd` destination), then led cover to cover to the hub, moving only while the eye looks away. Words are in `script.ts`; `story.ts` is the pure state machine (also the one-time tips afterwards; the eye's round is `features/stealth/sweep.ts`); `direct.ts` plays it into the world (travel via `world.travel`, the eye's acting via `watcher.script`, frights via `watcher.scare`); `Comms.svelte` is the crew channel, whose button sends a `shell.run` command that the terminal runs as typed input. Camera stands on the approach are `STATIONS` (`approach.ts`, which also builds the cover; `EntryController.setStation` glides between them, and the city keeps that water clear, `APPROACH_GAP`). **It must never lock content**: `skip` ends it anywhere, harmless commands always work, waiting beats time out, it cannot trace you, and the crew covers for you after a few catches. The Watcher's clock is paused while it runs.

### Scale

The tower is deliberately colossal: its top is lost in the cloud (`CLOUDS.baseY`) and the districts are specks at its foot, so the visitor feels small. Keep views low and looking up, keep the city well under it, and give far gate names extra size (`labelScale`).

### Arrival cinematic

`features/city/intro.ts` (`sampleIntro`, pure) scripts the camera, veil, captions, cathedral eye and portal ignition; `EntryController.playIntro`/`skipIntro` run it. It plays when the visitor types `intro` (the opening above is what brings them in now), any key or tap skips it, and `+page.svelte` preloads the viewport during the scan. The terminal stays mounted but slid away; if the viewport fails or stalls, the intro is abandoned so the terminal is never locked out.

Content lives in `src/lib/content/`:

- `resume.ts` — types, checks and assembles the resume every realm renders. **The words live in the JSON files there** (one file per section; guide in its README): change content there, not in rendering code. Field limits and the voxel-font character set are enforced by `content/schema.ts`; a new field goes there, in the `Resume` types, and in whatever renders it. Don't invent resume details — the source is `resume.pdf` (git-ignored, personal details redacted) or the owner — and never add a phone number, address or email. This is a resume site: keep only what would impress a recruiter.
- `locations.ts` — destination registry (id, title, tagline, accent colour), `cd` path resolution, and `locationDetails` (the resume lines the terminal prints on arrival).

Messages are declared by the part that owns them and combined in `app/messages.ts`. A **command** (`CommandBus`) is an instruction with exactly one handler that may refuse it, named `area.verb`; some answer (`ask`, with an object reply: a plain `true`/`false` is only yes or no). An **event** (`EventBus`) is a fact any number may hear, named `area.happened`. A second handler for a command throws, so release handlers on cleanup. Each feature serves its own commands (`serve.ts`: `watcher.*`, `opening.input`, `search.walk`, `fight.*`, `rewards.take`) and `createExperience` wires them; panels, the terminal and other features' directors **ask over the bus, never call a rule object to change it** (reading a store or snapshot is fine). The pure rule objects know nothing of the buses (`app/publish.ts` puts what they announce on the event bus). The composition root still calls its own parts directly for the clock and for resetting a visit.

- Commands: `map.open`/`map.close` (the map, served by `features/topology`), `shell.run` (handled by the terminal), `world.travel` (viewport; sent by `cd`), `scene.*` (director).
- `shell.aimed`: the destination being typed (`features/terminal/aim.ts`); the hub stirs that door, lights its fissures and turns the eye to it. A mouse resting on a door does the same (`pickBreach`).
- `world.picked`: a door or its name was clicked or tapped (`engine/scene/pointer.ts` tells taps from camera drags). The terminal runs it as `cd`, so history and the Watcher behave as if typed; never send `world.travel` for a click.
- `world.travelling` / `world.arrived`: `Viewport.svelte` shows the letterbox, ROUTING readout and arrival title card; `Terminal.svelte` prints `arrivalLines` on arrival.
- `shell.viewed`, `shell.pinged`, `world.ready`, `scene.changed`, `watcher.acted`, `story.advanced`, `search.reported`, `service.killed`.

Shell commands are built by `createCommands` (`features/terminal/commands.ts`, takes a `navigate` callback rather than the buses) and dispatched by `TerminalManager` (`features/terminal/terminal.ts`).

### The shell is a file system

`content/fs.ts` builds the whole resume as directories and files (one directory per destination), with path, glob, walk and tab-completion helpers. `cat`, `ls` and the rest (`features/terminal/shell-fs.ts`) read it; never put resume words in a command. Commands act on the world through `SystemHost`: `show` and `ping` become the `shell.viewed` and `shell.pinged` events, and `ps`/`kill` use `features/watcher/fleet.ts`, so killing a process drops a real drone (and `provoke`s the Watcher). `cd` navigates only when the place changes; `state.cwd` is the place, `state.dir` the directory. **Exploring must never be required**: arrival text says what is there, `cat */highlights.log` reads it all, labels are clickable, and the résumé page exists. Hidden files hold only game notes from the crew (a test enforces it), never claims about the owner. A new command also needs a `man` entry if it does something non-obvious, and a place in the opening's `HARMLESS` or `BLOCKED` list.

### Sound (`src/lib/features/audio/`)

All music and effects are synthesised with WebAudio (`synth.ts`), original to this project: no recordings, samples or licences. Keep it that way, or record each added file's source and licence. `score.ts` (generative chords and stray sounds) and `mood.ts` (tension and heartbeat from the Watcher) are pure; `engine.ts` schedules, and `app/sound.ts` maps Watcher, bus and scan events to sounds. A trip through a door has its own score (`warp.ts`, cues timed to `TRIP`; `app/sound.ts` plays it on `world.travelling` with `portal` set and fades it if the trip is cut short). It starts only after a user gesture, runs only in the terminal version (never on `/resume` or the chooser), suspends in hidden tabs and has a button plus the `audio` command. After changing levels, render it in an `OfflineAudioContext` and measure: unit tests cannot hear. The older `static/*.mp3` files are unused and their licence is not recorded.

### Light and drones

Voxels are for the world, not for effects. `engine/effects/beam.ts` is a smooth additive cone (the eye's search beam and drone searchlights); `engine/effects/spotlights.ts` + the `spotlights` chunk light the sea, cathedral, city and realm voxels where beams land (`Realm.light`). `features/watcher/flock.ts` flies smooth-meshed drones in every realm (`Realm.patrol`; pure paths in `flight.ts`) that close in as the Watcher hunts. `features/watcher/fleet.ts` holds which are down, shared state intended for the shell's `ps`/`kill`.

### Viewport (Babylon Lite)

Rendering uses **`@babylonjs/lite`** — a WebGPU-only, tree-shakable, functional API (factory functions + plain data, explicit `addToScene`/`removeFromScene`, `registerScene` then `startEngine`). It is **not** `@babylonjs/core`; don't use core class APIs (`new Scene`, `MeshBuilder`, `Vector3`, `Effect.ShadersStore`, inspector, etc.). Matrices are plain `Float32Array`s in Babylon layout (translation in [12..14]); helpers are in `engine/shared/math.ts`. Coordinates are left-handed (`facingBasis` in `engine/voxels/font.ts` gives a readable text basis for a facing direction).

Lifecycle (`app/world/Viewport.svelte` → `manager.ts`):

1. `createEngine` → `createSceneContext(engine, { defaultRenderTask: false })`.
2. `ViewportManager.run()`: `controller.onEnter()` builds content → `onBeforeRender` drives `controller.onUpdate(seconds)` → `registerScene` → `controller.onRegistered()` → `startEngine`.
3. `dispose()`: `stopEngine` → `controller.onExit()` → `disposeScene` → `disposeEngine`.

**All content is built up front, before `registerScene`** (pipelines must exist at registration), and toggled afterwards.

#### Realms

`EntryController` (`app/world/entry.ts`) owns the global `RenderingManager` (frame graph: MSAA HDR scene task → bloom → ACES image processing; fog; sky), the camera, and one `Realm` per location (`engine/scene/realm.ts`). Every realm sits at the world origin; **only the active one is visible** — `setActive(false)` sets thin-instance counts to 0 (`setThinInstanceCount`), so hidden realms cost nothing and keep their GPU resources. `applyTheme` re-skins fog/clear colour by mutating the existing objects in place (the render task and fog UBO writer hold references).

`goTo` runs a jump (`engine/scene/transition.ts`, pure `sampleTransition`, ~1.1s; **between the city and a place, or back, a warp gate through the door: `TRIP`/`PORTAL_TIMING`, ~4.2s, where both realms implement `Realm.chaos` (the `chaos` WGSL chunk breaks the world apart, toward the door going in, away from the camera coming out) and a `Wormhole` (`engine/scene/wormhole.ts`) forms round the camera with a light at its end**): lunge toward `from.exit(to)` with FOV warp → full-screen voxel wipe in the destination colour (`engine/scene/wipe.ts`, a 2D canvas painted via the `onCover` callback) → swap realms + theme behind the wall → burst in from `to.entry(from)` and settle on `to.rig(0)`. Requests mid-jump are queued.

- `CityRealm` (`features/city/metropolis.ts`, id `hub`) is **the city as a system**: wards, 47 machine buildings, streets, canals and the bridge from `topology`, placed by the pure `plan.ts` (the road runs west to east in the order a request travels; the tower stands north of the service row; the west region is across the water), in a sea of slowly rising voxels. Everything that moves comes from the live engine (`features/system/live.ts`, one `City` advanced by frame time): a dead machine goes dark, a slow one glows, the leader of each ledger shard, the log and the control plane wears a beacon, a street goes quiet when either end is gone, the bridge breaks when it is cut, pulses run along streets from where requests start. The camera stands at one ward at a time (`plan.ts` `STOPS`, a wide and a narrow pose each; `walker.ts` is the machine for where you stand, allowing only the next ward along a street). Shell words: `go <ward>`, `look <ward>` (the west region too, never entered outside the Blackout), `fail <machine|service|zone:a|bridge>`, `repair`, `map`; commands `city.go/look/fail/repair` and event `city.viewed` (`features/city/messages.ts`). The old tower hub, its rock, sea and weather were removed; their shaders are unused for now. Check real captures at both sizes after moving a stop or a building.
- Every destination is a place that _is_ its directory: a `PlaceRealm` (`features/places/place-realm.ts`) with an object per file and no voxel text. The realm's own file supplies only its layout (pure), theme, lamps and camera stands: `about.ts` (the Cortex), `archive.ts` (`/experience`, the model to follow: a flooded hall with a vault per job), `projects.ts` (the Foundry), `skills.ts` (the Helix) and `contact.ts` (the Signal), with shared shapes in `blocks.ts` and label placing in `slots.ts`. A place implements `focus(dir, file)` (walk the camera there), `ping(paths)` (light things up; hidden files appear only once turned up) and `markers()` (what can be labelled). The words are Svelte: `WorldLabels.svelte` (labels over the objects, a plain list on narrow screens; clicking one types the command) and `Record.svelte` (the open file). Check real captures after moving objects or the camera: labels must stay clear of the crew channel, the HUD and the terminal.

The city's structures are the living lattice (`spires.ts`, all wards including the tower; the tower's eye is drawn by `WatcherEye` as a `HostEye` with `drawn: true`); `citadel.ts` is only the rock and the shoreline. There is no cloud layer: the ceiling is masses adrift (`cloudCells`), and the ways between wards are lattice (`streets.ts`). The five section buildings are doors (`portals.ts`), the other 42 machines pods (`pods.ts`): a pod's state is read by its shader from a storage buffer (`LatticeSkin` with `states`, one vec4 each: power, slow, cordoned, unheard), never by rebuilding. The sea and eye share the `living-stone` chunk.

**Captures:** Chromium's full headless build shows WebGPU canvases blank or white here; use `chrome-headless-shell` (`~/.cache/ms-playwright/chromium_headless_shell-*/…/chrome-headless-shell`) for screenshots.

Lite quirk: a thin-instanced mesh first synced while its count is 0 has its colour buffer marked uploaded without any data. `VoxelField.setActive(true)` therefore re-sends colours; do the same for any new mesh that uses instance colours and starts hidden.

`VoxelField` (`engine/voxels/voxel-field.ts`) renders `Voxel` specs (position, size, colour, emission, `Motion`, params, `rigid`) with the `voxel` shader. Motion mode and params are packed into the instance matrix's spare fourth row (`world0.w`/`world1.w`/`world2.w`); colour+emission go in the thin-instance colour stream. **Everything is meant to look alive**: non-rigid voxels breathe and wander independently while the shape holds; text and panels (`textBlock`/`panel` in `engine/voxels/shapes.ts`) are `rigid` so they stay legible. Text uses the 5×7 voxel font in `engine/voxels/font.ts`.

#### Camera

`CameraController` (`engine/cameras/controller.ts`) is scripted: realms/transitions supply a base `Pose`; the viewer can drag to orbit around the base pose's target and scroll to zoom (`orbitPose` in `engine/cameras/director.ts`), plus a pointer-parallax lean. Viewer control is suppressed during jumps (`setPose(pose, 0)`), reset on arrival, and eased back in.

Generators take an injectable `random` and are tested deterministically with `seededRandom` (`$lib/test/random.ts`).

### Shaders

Lite's `createShaderMaterial` accepts **WGSL only**. Sources are in `engine/shaders/wgsl/<name>.{vertex,fragment}.wgsl`, bundled via `import.meta.glob(..., { query: '?raw' })` in `engine/shaders/manager.ts` and added to the `SHADERS` list. Shared code lives in `wgsl/chunks/` and is pulled in with a whole-line `#include<chunk>` (include-once; resolved by `engine/shaders/compose.ts`). WGSL has no overloading, so chunk function names must be unique (e.g. `hash3`/`noise3`).

Lite prepends a prelude to each stage — user WGSL must not redeclare these:

- `scene.*` (scene UBO: `viewProjection`, `view`, `vEyePosition`, `vFogInfos` = (mode, start, end, density), `vFogColor`)
- `shaderSystem.*` — system uniforms listed by name in the material's `uniforms` (`world`, `view`, `viewProjection`, `worldViewProjection`, `cameraPosition`, …)
- `shaderUniforms.*` — custom uniforms declared as `{ name, type, defaultValue }`
- `struct VertexInput` — declared `attributes` plus `world0..world3` for thin-instanced meshes

Entry points must be `mainVertex(input: VertexInput)` and `mainFragment(input: VertexOutput)`; each stage declares the same `VertexOutput` (shared via a `*-varyings` chunk). Avoid single-letter module-scope identifiers (the prelude's scene struct is named `a`). Every `shaderUniforms.X` / `shaderSystem.X` read in WGSL must be declared on the material — tests enforce this via `undeclaredUniforms` in `$lib/test/shader-uniforms.ts`. Chunks that read custom uniforms impose them on every material that includes them: `storm` needs `STORM_UNIFORMS`, `monolith`/`ocean-wave` need `footprintUniforms()` (the cathedral plinth). WGSL locals must avoid single-letter `a` (Lite's prelude names its scene struct `a`) and built-in type names like `array`.

### Testing Lite code

Node has no WebGPU, so viewport tests mock Lite with the shared double:

```ts
vi.mock('@babylonjs/lite', () => import('$lib/test/lite-mock'));
```

`lite-mock.ts` provides `vi.fn` factories returning plain objects plus `createFakeScene()`. `$lib/test/shader-uniforms.ts` has helpers for the uniform-declaration checks. When mocking classes whose methods are arrow-function fields, use explicit `vi.mock` factories (automock does not cover instance fields).
