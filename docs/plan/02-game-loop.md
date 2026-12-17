---
status: todo
priority: 2
summary: One tick contract and ordered system list for the frame, and a realm registry in place of the hand-written list.
feature: features/architecture-review.md
---

# Game loop and realm registry

## Goal

Owner, 2026-12-17: the app is a game; make it scale like one. Today six things advance in time with
six contracts, two loops tick the world, and nothing steps at a fixed rate
([evidence](../QUALITY.md#1-one-tick-many-shapes)). Realms are hand-listed and carry 25 optional hooks.

## Spec

```mermaid
flowchart LR
  raf["clock.ts"] --> gl["GameLoop<br/>clamp, sub-step"]
  gl --> list["UpdateList<br/>ordered, named systems"]
  list --> s1["entry systems"]
  list --> s2["CityRealm systems"]
  list --> s3["watcher, ambush, story"]
  reg["REALMS registry"] --> ent["EntryController"]
```

- `Tickable { update(dt: number): void }` in `core/`, and `UpdateList` (`add(name, system, priority)`
  returns a disposer; runs in priority order; wraps each in `perf.time`; can switch one off).
  Built on `DisposableManager`.
- One `GameLoop` owns the frame: variable step clamped to `MAX_STEP` (today only
  `app/director.ts:280`), with an optional fixed-step accumulator for the simulations (`watcher`,
  `ambush`, `story`) so they do not depend on frame rate. The Babylon `onBeforeRender` of
  `app/world/manager.ts:115` and `engine/stage/stage.ts:114` feed it; the stage keeps its own for a
  lone preview (`StagePart`).
- `EntryController.onUpdate` (`app/world/entry.ts:556`) becomes a list of systems (camera, pace,
  services, arrival, walker, fov, builder, hearing, hunt, arms, overlay). Order today is the
  contract: a test pins it.
- `CityRealm.update` (`visit/city/metropolis/metropolis.ts:1264`) registers each skin and effect itself
  (ocean, citadel, spray, rain, lattice, portals, pods, ...); also fixes the per-frame allocations at
  `metropolis.ts:1324,1325,1332,1343,1387` (cache what changes only with the ward).
- Realm registry: `REALMS: RealmDef[]` (`id`, `ward`, `create`) replacing `builds` at
  `app/world/entry.ts:292`, with `fought(id)` supplied once. Split the 25 optional hooks of
  `engine/scene/realm.ts:109-176` into capability interfaces (`Beatable`, `Quiet`, `Pingable`,
  `Speaker`, `Sighted`, ...); the controller calls `isBeatable(realm)` or realms subscribe to the
  `events` bus. A new place then touches one file.
- Not built: no change to what is drawn or heard; no ECS rewrite.

## Tasks

- [ ] `core/tickable.ts`: `Tickable`, `UpdateList`; test order, disposer, disable, error in one
      system does not stop the rest.
- [ ] `GameLoop` in `app/`, fed by the clock and Babylon; test clamp and sub-stepping with a fake clock.
- [ ] `EntryController.onUpdate` into registered systems; `entry.test.ts` passes, plus an order test.
- [ ] `CityRealm.update` into registered systems; remove the per-frame allocations; `metropolis.test.ts`
      passes. Measure frame time before and after at 1600x900 (`engine/perf`).
- [ ] Capability interfaces on `Realm`; each realm keeps only the hooks it uses.
- [ ] `REALMS` registry; a test that every ward and section has a realm, and adding a fake one needs
      no edit outside the registry.
- [ ] Update `docs/features/app.md` and `docs/machines/app.md`; delete the `QUALITY.md` section it fixes.

## Verify

- `pnpm vitest --run src/lib/app src/lib/core src/lib/engine src/lib/visit/city`, `pnpm check`.
- `pnpm verify`; play the opening and the city at 1600x900 and 390x780 (`--mute-audio`).
- Planted bug: the list runs in reverse order (CI only).

## Review

Filled in when the work reaches `reviewing`.
