---
status: todo
priority: 8
summary: One top-level loading state that loads the app's assets at the start; a `Loadable` interface for what a component must still wait on; a rescan for other shared interfaces.
needs: [constructor-props]
feature: features/app.md
---

# Loading

## Goal

Owner, 2026-12-17: a lot of things load in many places (fonts, the GPU check, the engine, the voxel
data). Load them once, at the top of the app's state machine, so a component does not wait on its
own. What must be waited on where it is used goes through one interface, `Loadable`. Then rescan for
other interfaces like it.

## What loads today

| What                                                                    | Where                                                                                       | Waited on by                           |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | -------------------------------------- |
| `JetBrains Mono` 400 and 700 (`document.fonts.load`, 600 ms cap)        | `app/screens/chooser/arrival.ts:58`                                                         | the chooser's arrival                  |
| The sign face (`FontFace.load`)                                         | `engine/effects/neon.ts:212`                                                                | the street's signs                     |
| WebGPU adapter                                                          | `app/screens/chooser/gpu.ts` via `GpuCheck`                                                 | the chooser's hack card                |
| The game's code (`import('#lib/app/world/Viewport.svelte')`, `./index`) | `routes/+page.svelte:193`, `app/enter.ts:6`                                                 | the page; `/resume` must never load it |
| The engine (`createEngine`)                                             | `app/world/Viewport.svelte:198`, `engine/stage/stage.ts:83`                                 | the viewport                           |
| Street cubes, scenery, citadel voxels (memoised promises)               | `visit/street/cubes.ts:23`, `visit/city/metropolis/scenery.ts:24`, `skyline/citadel.ts:129` | `StreetSet.create`, `CityRealm.create` |
| The world is up (`world.ready`, `worldReady`)                           | `routes/+page.svelte:201`, `app/world/manager.ts:123`                                       | the identity scan's `hold`             |

## Spec

```mermaid
stateDiagram-v2
  [*] --> loading
  loading --> chooser : critical ready (or patience over)
  chooser --> boot : choose
  note right of chooser : the rest loads here, behind the page
  boot --> scan : booted
```

- **`Loadable<T>`** in `core/loadable.ts`: `id`, `state` (`idle | loading | ready | failed`), `value`
  (once ready), `load(): Promise<T>` (idempotent: the same promise), `error`. A class
  `LoadableProps`-style: `new Task({ id, run })`. The memoised `scenery()` and `streetCubes()` become
  `Loadable`s; so does the font and the GPU check.
- **`Loader`** (a `Loadable` of a group): `critical` (fonts, GPU adapter: the chooser's needs, capped
  by patience as now) and `warm` (game code, engine, cubes, scenery, citadel: started once the
  chooser shows, never blocking it). It sends `loaded`/`failed` events to the app machine.
- **App machine** (`app/director.ts`, `docs/machines/app.md`): a new first state `loading`, left on
  the `critical` Loadable; `boot` and `scan` wait on `warm` only through the Breach and scan screens
  they already have (`hold`). Components that still need their own wait (a story, `Hub`) take a
  `Loadable` in their `XProps` and read its `state`, never `document.fonts` or a bare promise.
- **Never:** `/resume` loads no game code or `Loader`'s `warm` set; the prompt and `skip`, `ghost`,
  `blackout`, `/resume` stay reachable while anything loads (`AGENTS.md` product rules).
- Not built: a progress bar; retrying a failed load.

## Rescan (second part of the work)

Found by scanning method names across classes (counts of classes with the member, not yet shared
interfaces): `dispose` 52 (already `DisposableManager`), `update(dt)`/`tick` 70 (a `Ticking`
interface for `engine/` and `kit/` parts), `reset` 22 (`Resettable`), `start`/`stop` 27 (`Part`
exists in `core/machine.ts` for machines), `snapshot` 10 (`Snapshots<T>`), `machines()` 2 (`Mount`
sources), `locate` 4 (already `Realm`), `save`/`load` (`Persisted`, with the storage service of plan
07). The task: confirm each by reading the classes, add an interface only where two or more callers
use it as a type (a list, a registry, a director), and record the rest as "not worth one".

## Tasks

- [ ] `core/loadable.ts` (`Loadable`, `Task`, `Loader`) with tests: idempotent, failure, patience.
- [ ] Make fonts, GPU check, street cubes, scenery, citadel voxels, game code and engine `Loadable`s.
- [ ] `loading` state in the app machine; `docs/machines/app.md` and `features/app.md` updated;
      `destinations.ts` and the State map show it; e2e jump specs still pass.
- [ ] Remove each component's own wait (`arrival.ts` font wait, `neon.ts` font load) in favour of the
      `Loader`; `/resume` check: no game chunk is fetched.
- [ ] The rescan above, written as a short table in `features/architecture-review.md`.

## Verify

- `pnpm vitest --run src/lib/core src/lib/app`, `pnpm check`, `pnpm verify` once.
- Planted bug: `Loadable.load()` starts a second run (CI only).
- Capture the chooser at 1600x900 and 390x780 on a slow network profile.

## Review

Filled in when the work reaches `reviewing`.
