---
status: reviewing
priority: 3
summary: Scoped container and lifecycle helpers (`own`, optional decorators) in core; build the module singletons once in a composition root so a test or a second world gets its own; classes take proper game-development names.
needs: [game-loop]
feature: features/architecture-review.md
---

# Composition root, scopes and lifecycle

## Goal

Owner, 2026-12-17: scale and testability. Thirteen module singletons are imported from anywhere,
and the director injects only some of them
([evidence](../features/architecture-review.md#singletons-and-module-state)). Two worlds cannot
coexist and tests share state, and nothing owns a lifetime: a visit's state cannot be dropped and
rebuilt. The owner asked for a proper container and lightweight lifecycle annotations in `core`.
Decision: a **small hand-written scoped container**, `own()` first, decorators only if a spike passes.

## Spec

```mermaid
flowchart LR
  root["app/index.ts<br/>composition root"] --> app["Scope: app<br/>sound, settings"]
  app --> visit["Scope: visit<br/>story, collection, watcher, avatar, live"]
  visit --> chapter["Scope: chapter or realm<br/>its parts"]
  visit --> ui["Svelte via setContext"]
  visit --> ent["Experience, EntryController"]
```

**Lifecycle (`core/lifecycle.ts`)**

- `Lifecycle` base class: a protected `DisposableManager` and `own(part)`, which registers the part
  where it is made and returns it; `dispose` releases in the order registered
  (`docs/CODEQUALITY.md`).
    ```ts
    class Beams extends Lifecycle {
    	private readonly beam = this.own(new Beam({ scene: this.scene }));
    	constructor(private readonly scene: SceneContext) {
    		super();
    	}
    }
    ```
    Field initializers run before the constructor body: take what they need as a parameter property.
- **No decorators** (owner, 2026-12-17). The spike found Vite 8's oxc cannot lower standard
  decorators; a Babel/SWC step was judged glue, and the owner chose plain code. `Lifecycle` also
  has `listen(bus, name, handler)` and `handle(bus, name, handler)`: the name is a typed key, the
  payload follows from it, and the subscription is released on `dispose` through `own()`. The
  buses and the manual `bus.on` stay.

**Container (`core/scope.ts`), hand-written, no library**

- `Scope`: `provide(token, factory)`, `get(token)` (lazy, one instance per scope), `child()` (sees
  its parent's tokens), `dispose()` (reverse creation order, through `DisposableManager`). Tokens
  are typed keys, constructor arguments stay explicit: no reflection, no auto-wiring, no
  `inversify`/`tsyringe` (`reflect-metadata` and decorators of that kind do not suit Svelte and Vite).
- Three scopes: app (sound, settings), visit (story, collection, watcher, avatar, live, blackout),
  chapter or realm (its parts). Dropping a visit scope leaves the app scope alone.

**Singletons to move:** `story` (`visit/story/story.ts:1474`), `avatar`
(`visit/city/metropolis/avatar.ts:24`), `sound` (`kit/audio/engine.ts:349`), `fleet`, `services`,
`watcher` (`kit/watcher/*.ts:18,14,9`), `inventory` (`kit/rewards/inventory.ts:95`), `wrist`
(`kit/wrist/index.ts:10`), `blackout` (`visit/blackout/game.ts:296`), `live`
(`sims/system/live.ts:219`), `mapView` (`sims/topology/view.ts:31`), `scans`
(`kit/identity/verify.ts:27`).

- Each stays a class; the `export const x = new X()` line goes. `app/index.ts:11` builds the root
  scope and hands it to `Game` (`app/game.ts`), then `WorldHost`
  (`app/world/host.ts`). `director.ts:23,164,203,473,516` and `entry.ts:55,560,652,671` stop importing.
- Svelte reads services from `setContext` / `getContext` (a typed key per token); no screen imports
  a singleton. `architecture.test.ts` gains a rule: no exported instance of a class outside
  `app/index.ts`.
- **The game loops are injected, not made where they are used** (owner, 2026-12-17). Plan
  `game-loop` left three `new GameLoop(...)`: `Game` (`app/game.ts:143`), `WorldHost`
  (`app/world/host.ts:291`) and `Stage` (`engine/stage/stage.ts:162`). They are different on purpose,
  not duplicates: each has its own source of time and its own systems.

    | Loop          | Scope                    | Fed by                                              | Systems                           | Why not shared                                                                                                     |
    | ------------- | ------------------------ | --------------------------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
    | `visitClock`  | visit                    | the page's `requestAnimationFrame` (`app/clock.ts`) | fixed: the stage machine's `tick` | stops during the identity scan; its fixed-step remainder (`owed`) is visit state, so a new visit needs a fresh one |
    | `renderLoop`  | world (a child of visit) | Babylon's `onBeforeRender`                          | frame: the entry systems          | not stopped by the scan; its timer is the world's `FramePerf`                                                      |
    | stage preview | its own                  | Babylon, in Storybook and the lone preview          | frame: rig, camera, part, pose    | no visit, no world: a story builds its own scope                                                                   |

    Each is a typed token (`VISIT_CLOCK`, `RENDER_LOOP`) in the scope above. `Game`,
    `WorldHost` and `Stage` take their loop in `props` and register their systems on it; they do
    not construct it, so a test passes a fake or a real one it can drive by hand (`loop.advance(0.05)`),
    and two worlds each get their own. The systems stay registered by the class that owns them
    (`registerSystems`), which is the point of the list.

    `GameLoop`'s `time` (the `FramePerf` timer) becomes settable once, `loop.timeWith(perf.time)`,
    because `FramePerf` is built with the world and the loop earlier; or `FramePerf` becomes a token
    built first. Pick the second if `FramePerf` already moves to the scope. The city's own
    `SystemList` (`CityRealm.list`) takes the same timer in its props, so its 39 systems show in the
    Ctrl+Alt+P list too (today only the entry's 21 do).

### Names: proper game-development words (owner, 2026-12-17)

The classes should read like a game's, so a game developer finds their way in. 163 classes are
exported; the audit goes through them all and proposes a name for each that fits a standard term
and does not already have one. **The owner approves each rename in the Review table before it is
made** (nothing is renamed silently; this changes names in tests, docs and the admin map).

**What stays.** The owner's own words keep their meaning (`AGENTS.md`, `docs/README.md` Terms): a
_scene_ is only the Babylon scene, a _realm_ a scene a chapter hands the engine, a _set_ the 3D set
of one place, _stage_, _step_, _arrangement_, _unit_, _group_, _era_, and the `create*` / `build*` /
`serve*` verbs. A game engine's "Scene" or "Level" does not replace them.

**The vocabulary to reach for:**

| Idea                                  | Game word                                           | Not                                   |
| ------------------------------------- | --------------------------------------------------- | ------------------------------------- |
| Runs a thing every frame              | `System` (an `SystemList` entry), `Tickable`        | `Updater`, `Handler`                  |
| Owns and drives the frame             | `GameLoop`                                          | `Clock`, `Ticker`                     |
| Thing that acts in the world          | `Actor` (`ArmActor`, `LegActor` already)            | `Thing`, `Object`                     |
| Makes things appear over time         | `Spawner`; particles: `Emitter`                     | `Manager`, `Maker`                    |
| Reuses expensive things               | `Pool`                                              | `Cache` when it is a pool             |
| Looks something up by name            | `Registry`, `Library`                               | `Manager`, `Store`                    |
| The camera and where it sits          | `CameraRig`                                         | `Controller` for a camera             |
| Arms and weapon seen from the eyes    | `ViewModel` (the folder is already `viewmodel`)     | `ViewModel`                           |
| Heads-up display: labels, visor       | `Hud`                                               | `Hud`                                 |
| What the player carries or has earned | `Inventory`                                         | `Inventory`                           |
| A staged fight or set piece           | `Encounter`                                         | `Fight` (two classes share this name) |
| Drives the pacing of threats          | `Director` (as in an AI director: `AmbushDirector`) | `Manager`                             |
| A portal between places               | `Portal`                                            | `Portal`                              |
| A state with named states             | `StateMachine`                                      | `StateMachine`                        |
| The player's body moving about        | `CharacterController` (`CharacterController`)       | `CharacterController`                 |

**Candidates from a first read** (the audit confirms or drops each; none is decided):

| Today                                                                         | Proposed                                                                          | Why                                                                                   |
| ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `Game` (`app/game.ts`)                                                        | `GameDirector` or `Game`                                                          | It is the machine of machines and the root the page holds; `Game` is a product word   |
| `WorldHost`, `Controller` (`app/world/`)                                      | `WorldController` / `World`                                                       | `Entry` names a past design; the host of the 3D world                                 |
| `Renderer`, `ShaderLibrary`, `VoxelFactory`, `WorldRunner`, `TerminalSession` | `Renderer`, `ShaderLibrary`, `VoxelPool` or `VoxelBuffer`, `Viewport`, `Terminal` | `Manager` says nothing; each is a renderer, a library or a pool                       |
| `Ocean`, `Citadel`, `RainEmitter`, `SprayEmitter`                             | `Ocean`, `Citadel`, `RainEmitter`, `SprayEmitter`                                 | The first two are a thing; rain and spray are particle emitters                       |
| `CharacterController`, `HeadLook`, `Traveller`, `BuildIn`                     | `CharacterController`, `HeadLook`, `Warp`, `BuildIn`                              | Standard names for body, look, warp transition and spawn-in effect                    |
| `Hud`, `Inventory`, `ViewModel`, `Portal`, `Fight`                            | `Hud`, `Inventory`, `ViewModel`, `Portal`, `Encounter`                            | As in the table above                                                                 |
| `StateMachine`                                                                | `StateMachine`                                                                    | Clearer at the import; the owner says "machine" in docs, so docs keep both words once |
| `AudioEngine`, `AudioDirector`                                                | `AudioEngine`, `AudioListener`                                                    | The Web Audio and game-audio terms                                                    |
| `RollingStats`                                                                | `RollingStats`                                                                    | Says what it holds                                                                    |

- **Rules for the audit:** no new `Manager`, `Helper`, `Util` or `Handler` class names; a name says
  what the thing is in the game, not how it is built; two classes do not share one name
  (`Fight`, `Fleet`, `Hunt`, `Traveller` each exist twice today: rename one of each pair, folder
  names settling which).
- **How a rename is done:** `git mv` the file and the class together, fix imports with the editor's
  rename (never find and replace across words), update the `docs/` that name it and the admin map's
  names (`app/admin/destinations.ts`), run `pnpm check` and the folder's tests. One folder per
  commit-sized step, so a rename never mixes with a behaviour change.
- **Guard:** `architecture.test.ts` fails on a new exported class whose name ends in `Manager`,
  `Helper`, `Util` or `Handler`, and on two exported classes of one name. Its allowlist holds the ones
  still to rename and is emptied by the tasks below.
- Do the renames of `Game`, `WorldHost` and the `*Manager`s **in the same change that
  gives them the scope**, so each file is opened once; the rest follow, one unit at a time.

- Memo globals that back the avatar (`visit/city/metropolis/nav.ts:78,551,559`) become a lazily built
  `CityMap` the avatar owns. Pure memos of constants (`ambush/zones.ts:72`, `skyline/rampart.ts:404`) may
  stay; say so in the file.
- Not built: no DI framework, no change to the buses or machines, no ECS.

## Tasks

- [x] `core/lifecycle.ts`: `Lifecycle`, `own`; test release order, a part registered twice, and
      dispose called twice.
- [x] `core/scope.ts`: `Scope`, tokens, `child`; test laziness, one instance per scope, parent lookup,
      reverse disposal, and that disposing a child leaves the parent's services alive.
- [x] Spike (one hour, throwaway branch): standard decorators under `pnpm dev`, `pnpm test`,
      `pnpm build` and `pnpm storybook`. Record the answer here.
      **Answer (2026-12-17): dropped.** Vite 8's transformer (oxc, via rolldown) leaves `@x` decorator
      syntax in the output, so Node (vitest) and the browser cannot parse it; only a custom esbuild
      plugin for every `.ts` and `.svelte` would, which is a second build path for sugar. `Lifecycle`
      has `own`, `ownSubscriber`, `listen` and `handle` instead. If it passes, add `@owned`,
      `@onEvent`, `@onCommand`, `@system` with tests; if not, mark the decorators dropped with the
      reason and build the `Lifecycle.listen` / `handle` fallback instead.
- [x] `core/messaging/annotations.ts`: `@onEvent`, `@onCommand` (or the fallback); test that a
      handler fires, that a wrong name or a mismatched payload type fails to compile (a `// @ts-expect-error` test), that `dispose` unsubscribes, that a
      second `@onCommand` for one command is refused, and that a fake bus can be passed in. Move one
      class per folder over as the example.
- [x] Move the singletons one folder at a time, `kit` first, then `sims`, `visit`: each task keeps
      `pnpm test` green.
- [x] `Game` and `WorldHost` take the scope; remove the direct imports.
- [x] Game loops injected: tokens `VISIT_CLOCK` and `RENDER_LOOP` provided in the visit and world
      scopes; `Game`, `WorldHost` and `Stage` take `loop: GameLoop` in their props and
      drop `new GameLoop`; `app/index.ts` and the Storybook `Stage` host build them. Tests:
      `director.test.ts` and `entry.test.ts` build the loop themselves and drive it by hand; a
      second visit scope has a fresh fixed-step remainder (a stall in one does not carry to the next).
- [x] `FramePerf` timer reaches the loops without `new` inside a constructor, and `CityRealm`'s
      `SystemList` is timed by it (props, not ambient); the per-system CPU list shows the city's systems.
- [x] Svelte screens read the context (`Comms.svelte:8`, `Terminal.svelte:11`, and the rest `grep` finds).
- [x] Naming audit: every exported class listed with its proposed game name, or "keep" with a reason;
      the table goes to the owner in the Review. **No rename before the owner approves its row.**
- [x] The naming guard in `architecture.test.ts` with its allowlist of today's offenders.
- [x] Approved renames done, one unit at a time (`engine`, `kit`, `sims`, `visit`, `app`); the
      allowlist shrinks to nothing; docs and the admin map follow.
- [x] No hand-made `DisposableManager` is left (2026-12-18): every class that held one extends `Lifecycle` and registers parts with `own()`; the function-style ones (`watchPointer`, `serveWrist`, `directSound`) are small `Lifecycle` classes; per-run holders (`CameraRig`, `AudioEngine`, `Stage`) have a `Lifecycle` per run. `architecture.test.ts` fails on `new DisposableManager(` outside `core/`; the window is spoken to only through `WindowService` (guard too).
- [x] `architecture.test.ts` rule and a planted bug in `scripts/mutations.mjs`.
- [x] Update `docs/CODEQUALITY.md` (teardown: `own()` first), `docs/README.md` (Words in the code: the game vocabulary above), `docs/features/app.md` ("The frame": where each loop is provided), and the
      `docs/QUALITY.md` section this fixes.

## Verify

- `pnpm vitest --run src/lib/core src/lib/app`, `pnpm check`, `pnpm verify`; play the whole opening
  at 1600x900 and 390x780.
- `grep -rn "new GameLoop" src` finds only the composition root, the stage host and tests.
- A test builds two root scopes and shows a `story` beat in one leaves the other unchanged; another
  drops a visit scope and the app scope still works.

## Progress, 2026-12-17

Built and verified (`pnpm test`, `test:integration`, `build`, `build-storybook`, `e2e` all pass; `pnpm
check` and `lint` run again on TypeScript 7.1.2, 2026-12-18):

- `core/lifecycle.ts`, `core/scope.ts`, `core/scope-context.ts`, `app/services.ts` (the composition
  root: app, visit, world scopes). `DisposableManager` moved to `core/disposable.ts`
  (`core/disposable.ts` re-exports it).
- All twelve singletons, `scans` too (now a `Scans` class), are tokens; `app/index.ts` is the only
  exported instance. Screens read `getScope()`; stories call `provideStoryScope()`.
- Loops injected: `VISIT_CLOCK`, `RENDER_LOOP`, `Stage` takes `loop`; `timeWith` lets the world's
  profiler time the render loop and the city's own list.
- Guards in `architecture.test.ts`: no exported instance, no new `*Manager/Helper/Util/Handler`,
  no duplicate class name. Two planted bugs for `Scope` in `scripts/mutations.mjs` (CI runs them).

`own()` is now in every class that held a manager. `pnpm verify` passes whole (2026-12-18; the integration run uses half the cores and every `*.integration.test.ts` uses `integration()`). The whole opening, played from the chooser at 1600x900 and 390x780, ends at the harbour with no page error, and `cd /home/tyler` then `ls` work. Nothing is left open. `grep "new GameLoop" src` finds `app/services.ts`, `StageCanvas.svelte`, tests.

## Naming, applied 2026-12-17

The owner asked for consistent names inspired by games, so the audit's proposals were applied (the
list is in `docs/README.md`, Game words). Beyond the table: `Experience` is `Game` (`app/game.ts`),
`EntryController` is `WorldHost` (`app/world/host.ts`, in the owner's words "world host"), its base
`HostBase`, `Ear` is `AudioDirector` (`AudioListener` is a Web Audio global), `ViewportManager` is
`WorldRunner`, the duplicate names became `ChaseFight` / `PlaceFight`, `HuntRig` / `PlaceHunt`,
`DroneFleet`, and `Warp`. Variables (`inventory`, `sound`) keep their names; `Machine` is
`StateMachine` (`core/state-machine.ts`).

**The sweep covers every class** (owner, 2026-12-17): the rest were read one by one. Renamed again:
`CameraController` is `CameraRig`, `Gesturer` is `HeadActor` (beside `ArmActor`, `LegActor`),
`FaceLife` is `FaceActor`, `SteamPlume` and `FallDebris` are `SteamEmitter` and `DebrisEmitter`,
`Confetti` and `Shower` are `ConfettiEmitter` and `ConfettiBurst`, `Mesh` and `Traveller` of the
waypoints are `NavMesh` and `NavAgent`, `UpdateList` is `SystemList`, `Sleeper` is `Delay`, `Grid`
(faces) is `PixelGrid`, `Runner` (sims) is `SimRunner`. Kept as they are: the owner's words
(`Realm`, `Set`, `Stage`), the classes of the simulated distributed system in `sims/system`
(`Router`, `Gateway`, `Registry`, `Cache`, `Cluster`, …: they are the thing being simulated, named
for what it is), and names that are already game words (`Beam`, `Synth`, `Mixer`, `Crowd`, `Track`,
`Story`, `Watcher`, `Blackout`).

## Review

Done and verified 2026-12-18: `pnpm verify` passes (2736 unit, 2875 integration, 33 e2e); the opening
played whole at both sizes with no page error. To see it: ☰ menu → State map → open the opening
group and start it from its first button, then play to the harbour.

**What changed**

- `core/lifecycle.ts` (`own`, `ownSubscriber`, `listen`, `handle`, `disposeOwned`) and `core/scope.ts`;
  composition root `app/services.ts`; no exported instance but `game`; loops injected.
- **No hand-made `DisposableManager` is left.** 43 classes extend `Lifecycle`; the function-style
  ones (`watchPointer`, `serveWrist`, `directSound`) are small classes; per-run holders
  (`CameraRig`, `AudioEngine`, `Stage`) have a `Lifecycle` per run. Guard in `architecture.test.ts`.
- The page's `window` is spoken to only through `WindowService`; two direct uses fixed, guard added.
- Class names follow the game vocabulary (`docs/README.md`, Game words); the naming guard's allowlist is empty.
- Integration tests use `integration()`; the integration run uses half the cores.

**For you to judge**

- `WorldHost.handle` became `moveArms` (clash with `Lifecycle.handle`).
- At 390x780 the "menu" button overlaps a terminal line while Vesper speaks; not touched by this plan.
- Planted bugs for `Scope` run in CI (`pnpm test:mutations`, never locally); none for the new guards.
