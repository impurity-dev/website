---
status: todo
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
- **Decorators, behind a spike.** `@owned accessor beam: Beam` (an `accessor`, since a plain field
  decorator only sees the initial value, `undefined` when assigned in the constructor),
  `@system(priority)` (the plan `game-loop` list), and the two **messaging annotations** below. Standard TC39
  decorators (TypeScript 6, no `experimentalDecorators`); none in the repo today. **Spike first:** do
  Vite 8, Vitest 4 and Storybook compile and run them? If any does not, drop them: nothing else
  depends on them. If they pass, they are sugar over `own()`, never a second mechanism.

**Messaging annotations (`core/messaging/annotations.ts`, owner, 2026-12-17)**

Today a class wires its handlers by hand in the constructor (`bus.on(...)`, `commands.handle(...)`)
and must remember to release each. Two method decorators declare it instead, and the `Lifecycle`
releases them on `dispose`:

```ts
class Walker extends Lifecycle {
	@onEvent('waypoint:reached') // EventBus: any number of listeners
	private arrived(p: WaypointReached) {}

	@onCommand('walk:to') // CommandBus: exactly one handler per command
	private walkTo(p: WalkTo): boolean {}
}
```

- `@onEvent(name)` registers a listener (`EventBus.on`); `@onCommand(name)` registers the one
  handler (`CommandBus`, which already refuses a second). **Both are kept** (owner, 2026-12-17); the
  two buses stay.
- **The name is a typed string, and the payload follows from it.** Each decorator is made once per
  bus map, so the name autocompletes and a wrong one fails `pnpm check`:
    ```ts
    export const onEvent = eventDecorator<AppEvents>(); // name: keyof AppEvents
    export const onCommand = commandDecorator<AppCommands, AppReplies>();
    // eventDecorator<T>() => <K extends keyof T>(name: K) =>
    //   (method: (this: any, payload: T[K]) => void, ctx: ClassMethodDecoratorContext) => void
    ```
    A decorator cannot write the method's parameter type for you, so the method declares it and the
    compiler checks it against the name: `@onEvent('waypoint:reached') f(p: WalkTo)` is an error.
    `onCommand` also checks the return: the reply type of that command, or `boolean | void`.
    The fallback `this.listen(bus, 'name', (p) => ...)` infers `p` fully from the string, like
    `bus.on` does today.
- They only record `(name, method)` on the class; `Lifecycle` binds them to the buses it is given
  (from the `Scope`) at construction and unsubscribes through `own()`. No decorator calls a bus
  itself, so a test builds the class with a fake bus. The manual `bus.on` stays valid, and the same
  `Listens` / `Announces` / `Handles` / `Sends` narrowing types apply.
- Same spike gate as the other decorators: if they fail, the fallback is a `this.listen(bus, name,
handler)` / `this.handle(bus, name, handler)` pair on `Lifecycle` that does the same through
  `own()`, so the team keeps one release path either way.

**Container (`core/scope.ts`), hand-written, no library**

- `Scope`: `provide(token, factory)`, `get(token)` (lazy, one instance per scope), `child()` (sees
  its parent's tokens), `dispose()` (reverse creation order, through `DisposableManager`). Tokens
  are typed keys, constructor arguments stay explicit: no reflection, no auto-wiring, no
  `inversify`/`tsyringe` (`reflect-metadata` and decorators of that kind do not suit Svelte and Vite).
- Three scopes: app (sound, settings), visit (story, collection, watcher, avatar, live, blackout),
  chapter or realm (its parts). Dropping a visit scope leaves the app scope alone.

**Singletons to move:** `story` (`visit/story/story.ts:1474`), `avatar`
(`visit/city/metropolis/avatar.ts:24`), `sound` (`kit/audio/engine.ts:349`), `fleet`, `services`,
`watcher` (`kit/watcher/*.ts:18,14,9`), `collection` (`kit/rewards/collection.ts:95`), `wrist`
(`kit/wrist/index.ts:10`), `blackout` (`visit/blackout/game.ts:296`), `live`
(`sims/system/live.ts:219`), `mapView` (`sims/topology/view.ts:31`), `scans`
(`kit/identity/verify.ts:27`).

- Each stays a class; the `export const x = new X()` line goes. `app/index.ts:11` builds the root
  scope and hands it to `Experience` (`app/director.ts`), then `EntryController`
  (`app/world/entry.ts`). `director.ts:23,164,203,473,516` and `entry.ts:55,560,652,671` stop importing.
- Svelte reads services from `setContext` / `getContext` (a typed key per token); no screen imports
  a singleton. `architecture.test.ts` gains a rule: no exported instance of a class outside
  `app/index.ts`.
- **The game loops are injected, not made where they are used** (owner, 2026-12-17). Plan
  `game-loop` left three `new GameLoop(...)`: `Experience` (`app/director.ts:143`), `EntryController`
  (`app/world/entry.ts:291`) and `Stage` (`engine/stage/stage.ts:162`). They are different on purpose,
  not duplicates: each has its own source of time and its own systems.

    | Loop          | Scope                    | Fed by                                              | Systems                           | Why not shared                                                                                                     |
    | ------------- | ------------------------ | --------------------------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
    | `visitClock`  | visit                    | the page's `requestAnimationFrame` (`app/clock.ts`) | fixed: the stage machine's `tick` | stops during the identity scan; its fixed-step remainder (`owed`) is visit state, so a new visit needs a fresh one |
    | `renderLoop`  | world (a child of visit) | Babylon's `onBeforeRender`                          | frame: the entry systems          | not stopped by the scan; its timer is the world's `FramePerf`                                                      |
    | stage preview | its own                  | Babylon, in Storybook and the lone preview          | frame: rig, camera, part, pose    | no visit, no world: a story builds its own scope                                                                   |

    Each is a typed token (`VISIT_CLOCK`, `RENDER_LOOP`) in the scope above. `Experience`,
    `EntryController` and `Stage` take their loop in `props` and register their systems on it; they do
    not construct it, so a test passes a fake or a real one it can drive by hand (`loop.advance(0.05)`),
    and two worlds each get their own. The systems stay registered by the class that owns them
    (`registerSystems`), which is the point of the list.

    `GameLoop`'s `time` (the `FramePerf` timer) becomes settable once, `loop.timeWith(perf.time)`,
    because `FramePerf` is built with the world and the loop earlier; or `FramePerf` becomes a token
    built first. Pick the second if `FramePerf` already moves to the scope. The city's own
    `UpdateList` (`CityRealm.list`) takes the same timer in its props, so its 39 systems show in the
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
| Runs a thing every frame              | `System` (an `UpdateList` entry), `Tickable`        | `Updater`, `Handler`                  |
| Owns and drives the frame             | `GameLoop`                                          | `Clock`, `Ticker`                     |
| Thing that acts in the world          | `Actor` (`ArmActor`, `LegActor` already)            | `Thing`, `Object`                     |
| Makes things appear over time         | `Spawner`; particles: `Emitter`                     | `Manager`, `Maker`                    |
| Reuses expensive things               | `Pool`                                              | `Cache` when it is a pool             |
| Looks something up by name            | `Registry`, `Library`                               | `Manager`, `Store`                    |
| The camera and where it sits          | `CameraRig`                                         | `Controller` for a camera             |
| Arms and weapon seen from the eyes    | `ViewModel` (the folder is already `viewmodel`)     | `ViewBody`                            |
| Heads-up display: labels, visor       | `Hud`                                               | `Overlays`                            |
| What the player carries or has earned | `Inventory`                                         | `Collection`                          |
| A staged fight or set piece           | `Encounter`                                         | `Fight` (two classes share this name) |
| Drives the pacing of threats          | `Director` (as in an AI director: `AmbushDirector`) | `Manager`                             |
| A portal between places               | `Portal`                                            | `Doorway`                             |
| A state with named states             | `StateMachine`                                      | `Machine`                             |
| The player's body moving about        | `CharacterController` (`Walker`)                    | `Walker`                              |

**Candidates from a first read** (the audit confirms or drops each; none is decided):

| Today                                                                                     | Proposed                                                                          | Why                                                                                       |
| ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `Experience` (`app/director.ts`)                                                          | `GameDirector` or `Game`                                                          | It is the machine of machines and the root the page holds; `Experience` is a product word |
| `EntryController`, `Controller` (`app/world/`)                                            | `WorldController` / `World`                                                       | `Entry` names a past design; the host of the 3D world                                     |
| `RenderingManager`, `ShaderManager`, `VoxelManager`, `ViewportManager`, `TerminalManager` | `Renderer`, `ShaderLibrary`, `VoxelPool` or `VoxelBuffer`, `Viewport`, `Terminal` | `Manager` says nothing; each is a renderer, a library or a pool                           |
| `OceanManager`, `CitadelManager`, `RainManager`, `SprayManager`                           | `Ocean`, `Citadel`, `RainEmitter`, `SprayEmitter`                                 | The first two are a thing; rain and spray are particle emitters                           |
| `Walker`, `Head`, `Traveller`, `Builder`                                                  | `CharacterController`, `HeadLook`, `Warp`, `BuildIn`                              | Standard names for body, look, warp transition and spawn-in effect                        |
| `Overlays`, `Collection`, `ViewBody`, `Doorway`, `Fight`                                  | `Hud`, `Inventory`, `ViewModel`, `Portal`, `Encounter`                            | As in the table above                                                                     |
| `Machine`                                                                                 | `StateMachine`                                                                    | Clearer at the import; the owner says "machine" in docs, so docs keep both words once     |
| `SoundEngine`, `Ear`                                                                      | `AudioEngine`, `AudioListener`                                                    | The Web Audio and game-audio terms                                                        |
| `Rolling`                                                                                 | `RollingStats`                                                                    | Says what it holds                                                                        |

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
- Do the renames of `Experience`, `EntryController` and the `*Manager`s **in the same change that
  gives them the scope**, so each file is opened once; the rest follow, one unit at a time.

- Memo globals that back the avatar (`visit/city/metropolis/nav.ts:78,551,559`) become a lazily built
  `CityMap` the avatar owns. Pure memos of constants (`ambush/zones.ts:72`, `skyline/rampart.ts:404`) may
  stay; say so in the file.
- Not built: no DI framework, no change to the buses or machines, no ECS.

## Tasks

- [ ] `core/lifecycle.ts`: `Lifecycle`, `own`; test release order, a part registered twice, and
      dispose called twice.
- [ ] `core/scope.ts`: `Scope`, tokens, `child`; test laziness, one instance per scope, parent lookup,
      reverse disposal, and that disposing a child leaves the parent's services alive.
- [ ] Spike (one hour, throwaway branch): standard decorators under `pnpm dev`, `pnpm test`,
      `pnpm build` and `pnpm storybook`. Record the answer here. If it passes, add `@owned`,
      `@onEvent`, `@onCommand`, `@system` with tests; if not, mark the decorators dropped with the
      reason and build the `Lifecycle.listen` / `handle` fallback instead.
- [ ] `core/messaging/annotations.ts`: `@onEvent`, `@onCommand` (or the fallback); test that a
      handler fires, that a wrong name or a mismatched payload type fails to compile (a `// @ts-expect-error` test), that `dispose` unsubscribes, that a
      second `@onCommand` for one command is refused, and that a fake bus can be passed in. Move one
      class per folder over as the example.
- [ ] Move the singletons one folder at a time, `kit` first, then `sims`, `visit`: each task keeps
      `pnpm test` green.
- [ ] `Experience` and `EntryController` take the scope; remove the direct imports.
- [ ] Game loops injected: tokens `VISIT_CLOCK` and `RENDER_LOOP` provided in the visit and world
      scopes; `Experience`, `EntryController` and `Stage` take `loop: GameLoop` in their props and
      drop `new GameLoop`; `app/index.ts` and the Storybook `Stage` host build them. Tests:
      `director.test.ts` and `entry.test.ts` build the loop themselves and drive it by hand; a
      second visit scope has a fresh fixed-step remainder (a stall in one does not carry to the next).
- [ ] `FramePerf` timer reaches the loops without `new` inside a constructor, and `CityRealm`'s
      `UpdateList` is timed by it (props, not ambient); the per-system CPU list shows the city's systems.
- [ ] Svelte screens read the context (`Comms.svelte:8`, `Terminal.svelte:11`, and the rest `grep` finds).
- [ ] Naming audit: every exported class listed with its proposed game name, or "keep" with a reason;
      the table goes to the owner in the Review. **No rename before the owner approves its row.**
- [ ] The naming guard in `architecture.test.ts` with its allowlist of today's offenders.
- [ ] Approved renames done, one unit at a time (`engine`, `kit`, `sims`, `visit`, `app`); the
      allowlist shrinks to nothing; docs and the admin map follow.
- [ ] Move one existing class per folder to `Lifecycle.own()` as the pattern's example
      (`visit/city/places/place-realm.ts:568` is the first).
- [ ] `architecture.test.ts` rule and a planted bug in `scripts/mutations.mjs`.
- [ ] Update `docs/CODEQUALITY.md` (teardown: `own()` first), `docs/README.md` (Words in the code: the game vocabulary above), `docs/features/app.md` ("The frame": where each loop is provided), and the
      `docs/QUALITY.md` section this fixes.

## Verify

- `pnpm vitest --run src/lib/core src/lib/app`, `pnpm check`, `pnpm verify`; play the whole opening
  at 1600x900 and 390x780.
- `grep -rn "new GameLoop" src` finds only the composition root, the stage host and tests.
- A test builds two root scopes and shows a `story` beat in one leaves the other unchanged; another
  drops a visit scope and the app scope still works.

## Review

Filled in when the work reaches `reviewing`.
