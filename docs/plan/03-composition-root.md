---
status: todo
priority: 3
summary: Scoped container and lifecycle helpers (`own`, optional decorators) in core; build the module singletons once in a composition root so a test or a second world gets its own.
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
  `@subscribes(events, 'name')`, `@system(priority)` (the plan `game-loop` list). Standard TC39
  decorators (TypeScript 6, no `experimentalDecorators`); none in the repo today. **Spike first:** do
  Vite 8, Vitest 4 and Storybook compile and run them? If any does not, drop them: nothing else
  depends on them. If they pass, they are sugar over `own()`, never a second mechanism.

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
      `@subscribes`, `@system` with tests; if not, mark this task dropped with the reason.
- [ ] Move the singletons one folder at a time, `kit` first, then `sims`, `visit`: each task keeps
      `pnpm test` green.
- [ ] `Experience` and `EntryController` take the scope; remove the direct imports.
- [ ] Svelte screens read the context (`Comms.svelte:8`, `Terminal.svelte:11`, and the rest `grep` finds).
- [ ] Move one existing class per folder to `Lifecycle.own()` as the pattern's example
      (`visit/city/places/place-realm.ts:568` is the first).
- [ ] `architecture.test.ts` rule and a planted bug in `scripts/mutations.mjs`.
- [ ] Update `docs/CODEQUALITY.md` (teardown: `own()` first), `docs/features/app.md`, and the
      `docs/QUALITY.md` section this fixes.

## Verify

- `pnpm vitest --run src/lib/core src/lib/app`, `pnpm check`, `pnpm verify`; play the whole opening
  at 1600x900 and 390x780.
- A test builds two root scopes and shows a `story` beat in one leaves the other unchanged; another
  drops a visit scope and the app scope still works.

## Review

Filled in when the work reaches `reviewing`.
