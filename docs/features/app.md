# App flow, machines and messages

[Documents](../README.md) · Diagrams of states: [app](../machines/app.md), [all](../machines/README.md)

## Two ways in

```mermaid
flowchart LR
  load["fresh load of /"] --> chooser["Chooser"]
  chooser -->|terminal| boot["boot: break-in"] --> scan["identity scan"] --> world["world + docked terminal"]
  chooser -->|plain| resume["/resume"]
  world <-->|"resume / hack, asks y/N"| resume
```

- `/` asks every fresh load, and saved state never picks the first screen: the server can't see it, so
  the chooser would flash. The chooser is its own feature: [landing](landing.md).
- The address follows the app machine (`app/game/hack-url.ts`): `/` on the chooser, then
  `/hack?state=boot`, `scan`, `world.<stage>` (`hackAddress`; `/hack` is the same page, a route of its own so the address can be reloaded or shared). `/resume` is its own page, whose top directory is the owner's home: `cd ..` from there asks y/N and returns to the landing page (`resume-commands.ts`).
- The terminal version always starts at the break-in. Only coming back from `/resume` in the same
  visit carries on (the machine lives in memory).
- Over the visit there is one button, `app/screens/Menu.svelte`: volume (0 mutes), the plain
  résumé and, with `ADMIN`, the [state map](admin.md).
- Pages outside the game enter through `app/game/enter.ts`, which loads the game's code on request.
- `+page.svelte` draws `$experience.app`; in the world, the stage's entry in `STAGES`.

## Loading

```mermaid
flowchart LR
  page["page mounts: game.load()"] --> cl["app:loading<br/>ChooserLoadableState<br/>fonts, gpu (warms the rest)"]
  cl -->|"loads in, or patience"| chooser["app:chooser<br/>params: gpu"]
  chooser --> boot["app:boot"] --> ls["app:loadingScan<br/>ScanLoadableState<br/>code, cubes, scenery, stone"]
  ls -->|"params: WorldLoads (the code)"| scan["app:scan"] -->|"params: WorldLoads"| world["app:world"]
  world --> host["Viewport → WorldHost → buildWorld"]
  host -->|"ask load.cubes / scenery / stone / face"| bus["app bus → AssetLoader"]
  bus --> ls
```

- **States are classes** (`State`, `core/machine/state-machine.ts`): `enter(from, params)`, `exit(to)` (what it
  returns is handed to the next state), `on` (a handler may return `moveTo(state, params)`). `go(to,
params)` carries params too. `P` is a machine's map of what each state takes, so params are checked
  as written. Record states still work until every machine is migrated (plan 08).
- **A loading state** (`LoadableState`, `core/machine/loadable-state.ts`) waits on `LoadableMachine`s (`idle →
running → ready | failed`), then moves on by itself, handing the values on. A failed load does not
  block; `patience` moves it on with what is in. Nothing fetches before `arm()` (`game.load()`).
- The page reads `game.gpu` (the chooser's params) and `game.assets` (the viewport's code only). **Params carry
  what the next state cannot start without; anything else is asked for on a bus** (`docs/features/messaging.md`):
  `buildWorld` asks `load.cubes`, `load.scenery`, `load.stone`, `load.face` of the app bus, so a new asset changes
  `AppCommands` and the loader, not every state on the way. The scan state still _waits_ on all four.
  Stories build `new StreetSet({ cubes })` and `storyRealm` (`_storybook/story-scope.ts`).
- `Arrival` and `GpuCheck` hold no waits: the chooser lights when the app leaves `loading`.
- `/resume` never imports `app/game/loading.ts`: `e2e/jump/resume.spec.ts` checks no game chunk loads.
- Names: an `XMachine` of `XState`s, a loading state `XLoadableState` (the lint rule lets `new` make them).
- Not built: a progress bar; retrying a failed load.

## The game

`app/game/game.ts` is the machine of machines. Each stage's machine is its child, so
`game.app.path()` reads like `app:world → stages:opening → story:arcade → arcade:claw`.

- **Only the game starts or stops a stage** (`stage.*` commands). A stage may end itself and
  the game follows.
- What a stage shows is data (`app/stage/stages.ts`), never recomputed from flags in a component.
- **One clock** (`app/game/game-clock.ts` → `game.tick`) stops during an identity scan. Components do
  not tick game objects; meters read the `frames` store. What runs each frame: [The frame](#the-frame).
- `createExperience` takes its parts, so tests build a fresh one.

## The frame

```mermaid
flowchart LR
  raf["clock.ts rAF"] --> exp["Game.tick(wall)"] --> gl1["GameLoop<br/>clamp, fixed steps"]
  gl1 --> fx["fixed: 'visit'<br/>the stage machine's tick:<br/>story, watcher, ambush"]
  bj["Babylon onBeforeRender"] --> mgr["runner.ts"] --> ent["WorldHost.onUpdate(wall)"] --> gl2["GameLoop<br/>clamp"]
  gl2 --> sys["frame: SYSTEMS, in order<br/>camera, pace, ... world, arms, overlay"]
  sys --> cr["'world': CityRealm.update<br/>SystemList of 39 systems"]
  stg["Stage (lone preview)"] --> gl3["GameLoop: rig, camera, part, pose"]
```

- **One contract** (`core/machine/tickable.ts`): `Tickable { update(dt) }`; an `SystemList` runs named
  systems by priority (equal ones in the order added), each timed by `perf.time`, a thrower
  logged and the rest still run; `enable(name, false)` switches one off to profile it.
- **`GameLoop`** (`core/machine/game-loop.ts`): wall time clamped to `MAX_STEP` (0.1 s) for every loop; its
  `fixed` list steps in whole `FIXED_STEP` (1/60 s) from what has built up, its `frame` list once
  with the clamped step; fixed first. Three loops share the class, each fed by its own source and
  **injected, never made where used**: `VISIT_CLOCK` (visit scope, `Game`, fixed `'visit'`
  system; a new visit scope has a fresh remainder), `RENDER_LOOP` (world scope, made by
  `Viewport.svelte`, `WorldHost`, frame only; the controller times it with its `FramePerf`,
  `loop.timeWith`, and the city's own list too), and a lone `Stage` preview (its host,
  `StageCanvas`, makes one).
- **Scopes** (`core/lifecycle/scope.ts`, built in `app/game/services.ts`): app (settings, sound) → visit (story,
  watcher, avatar, live, buses, hub, ambushes, …) → world (render loop, `WorldParts`) → scene (one
  per engine: `SHADER_LIBRARY`, `VOXELS`, `createSceneScope`). `get` is lazy, one instance per
  scope; `dispose` goes children first, newest first. Screens read the visit scope with
  `getScope()` (`core/lifecycle/scope-context.ts`); stories call `provideStoryScope()`
  (`lib/_storybook/story-scope.ts`); a test builds its parts with `gameParts()` / `testVisitScope()`
  (`lib/_test/game-parts.ts`), which `override` tokens.
- **Injection** (plan 12, owner 2026-12-18): what is shared, could be shared or needs a mock in a
  test is **injected** (a token in a scope, or a prop), never `new`-ed inside a class. Lifetimes:
  `singleton` (default, kept and disposed by its scope) and `transient` (new each `get`, the caller
  owns it). `override(token, factory)` is for tests and refuses after the first `get`; a cycle
  throws `cycle: a -> b -> a`; `validate(tokens)` builds them now. Factories are tokens too
  (`EXPLORERS`, `CITIES`, `WORLD_PARTS`). Classes never see `Scope`; only `app/`, `core/` and
  `lib/_test` do (ESLint: no `Scope` import elsewhere;
  `app/game/services.test.ts`: every token is provided).
    - **Who builds what** (plan 03, done): when a class needs a part, ask whether a test
      must fake or record it. If so it is a typed member of the class's `props` (the instance, built by the
      composition root: `app/game/services.ts`, a `*Parts` object, a test's `setup()`), or, where the part needs
      what only the class has (the scene, its own closures), a member of a named parts object that makes
      it (`WorldParts.frames/intro/hud/buildIn/huntRig`, `PlayerParts.feet/cameraController/head`,
      `AudioParts`, `PlaceSkinParts`, `ScenarioRuns`, `Chases`, `ChaseFights`). Beams are built where the
      parts are assembled and passed in (`Atmosphere.searchlights`, `StreetLamps.welcome`). If no test fakes
      it, the class writes `new X(...)` and the test runs the real one. There is no `make` function, no
      `MAKE` token and no maker passed round (`src/lib/no-make.test.ts` fails if one returns). Optional
      props with a default (`Cluster.network`, `PlaceRealm.hunt/fight`, `Game.intrusion`,
      `Story.explorers`, `City.env/telemetry`, `LabSession.cities`, `ViewModel.presence/actor/legActor`)
      let a test hand in its own.
    - **Settings** is made once by `routes/+layout.svelte` (`core/runtime/settings-context.ts`) and read by
      `/resume` and the game page, which gets its visit from `visitOf(window, settings)`
      (`app/index.ts`); `enterTerminal` hands the résumé page's copies to the same visit.

- **The simulations are fixed-step**: the whole stage machine gets its `tick` event at 1/60 s, so
  story, Watcher and ambushes do not depend on the frame rate. Draw-side easing stays on the
  frame's step. A stall costs at most `MAX_STEP`: the rest is lost, as before.
- **Entry systems** (`SYSTEMS` in `entry.ts`, pinned by a test): each reads what the earlier ones
  left in `frame` (`pace` sets the world's step, `watch` the snapshot). `arriving` is fixed at
  the frame's start; while it plays only `camera, pace, landed, services, arrival, arms` run.
- **City systems** (`CityRealm.registerSystems`): each skin and effect is one named system;
  `systems()` lists them. A new effect adds a line there. What changes only with the ward
  (`wardsNear`), the doors' tints and the turned skins are cached, not rebuilt per frame.
- **Not ECS** (owner asked, 2026-12-17): few heterogeneous actors, the cost is on the GPU, and
  state lives in machines and buses. Revisit only for hundreds of CPU-simulated agents in one
  realm, as a typed-array store in that realm's `sims/`, not an app-wide world.

## Realms

- `WorldHost` (`host/host.ts`) runs each frame; the arrival is `Intro` (`intro.ts`), the head's look back and the lens are `Parallax` (`parallax.ts`), a trip between realms is `Warp` (`warp.ts`). Each is given what it drives as a `host` object.

- `Realm` (`engine/scene/realm.ts`) is `RealmCore` (id, theme, rig, entry, exit, setActive,
  update, dispose) plus any of the **capabilities**, one small interface each (`Beatable`,
  `Quiet`, `Pingable`, `Speaker`, `Focusable`, `Warpable`, `Sighted`, `Framed`, `Patrolled`, ...).
  A realm declares its own with `implements RealmCore, Beatable, ...`; the controller asks with a
  guard (`isBeatable(realm)`) before it broadcasts.
- **`REALMS`** (`app/host/realms.ts`) lists every realm but the city: `{ id, create }`, built in
  order by `WorldHost.onEnter`, each told its fights as `place.fought` of its own id. A
  new place is one row and its own file; a test checks every section and the hideout has one.

## Machines (`core/machine/state-machine.ts`)

- Each state lists where it may go; anything else throws. Rules live in its handlers.
- A state may have a child. Parents offer events to the child first; a child mid-move refuses
  (that is how a child reports its end: the parent re-checks the world).
- Stopping a machine counts as a change to its first state.
- Plain values (signal, timers, what was collected) stay plain data.

## Messages

```mermaid
flowchart LR
  ui["panels, terminal, directors"] -->|"command: area.verb"| cbus[(CommandBus)] --> serve["one handler (serve.ts)"]
  serve --> rules["pure rule objects"]
  rules --> publish["app/game/publish.ts"] -->|"event: area.happened"| ebus[(EventBus)] --> any["any listeners"]
```

- A **command** has exactly one handler, which may refuse; a second handler throws, so release
  on cleanup. `ask` replies with an object (a bare boolean is only yes or no).
- Each part declares its own `messages.ts`; `app/stage/messages.ts` combines them.
- Ask over the bus to change a rule object; reading a store or snapshot is fine. The pure rules
  know nothing of the buses.

| Message                              | Meaning                                                |
| ------------------------------------ | ------------------------------------------------------ |
| `stage.jump`                         | Start afresh anywhere ([admin](admin.md))              |
| `shell.run`                          | Run a line as if typed                                 |
| `shell.aimed`                        | A destination is being typed: its door stirs           |
| `world.travel`                       | Jump (sent by `cd`; never for a click)                 |
| `world.picked`                       | A door was clicked; the terminal runs `cd`             |
| `world.travelling` / `world.arrived` | Letterbox, readout, title card; arrival lines          |
| `map.open` / `map.close`             | The `map` view (`sims/topology`)                       |
| `atmosphere.changed`                 | The visit's mood ([sound and mood](sound-and-mood.md)) |
