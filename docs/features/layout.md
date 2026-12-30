# Layout of `src/lib`

[Documents](../README.md) · Held by `src/lib/layout.test.ts` (this page) and `scripts/dependency-cruiser.mjs` (the layers).

```mermaid
flowchart LR
  core --> content --> engine --> environment --> kit --> visit --> player --> app --> routes
  content --> sims --> kit
  sims --> resume --> routes
  kit --> resume
```

A path says what a file is before it is opened: a **layer**, a **unit** (or group), then a **role**.

| Layer          | Groups (a folder named for what its files do)                                                                                                                                                |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `core/`        | `machine/` (state machine, loadable, game loop), `lifecycle/` (scope, registry, disposable), `data/` (rng, table, storage), `runtime/` (settings, window, logging, admin, e2e), `messaging/` |
| `content/`     | Résumé words, locations, file system (flat, data)                                                                                                                                            |
| `engine/`      | `math/`, `voxels/{lattice,figures}`, `effects/{light,particles,surface}`, `scene/`, `shaders/` (`wgsl/` is data), `perf/`                                                                    |
| `environment/` | `control/`, `base/`, `compound/`, `complex/`: reusable objects ([environment.md](environment.md))                                                                                            |
| `sims/`        | `system/{consensus,ops,services/{edge,data,fleet}}`, `topology/`: pure simulators                                                                                                            |
| `kit/`         | Units shared by chapters: `audio/{effects,synth,mixer,beds}`, `shell/{commands,themes,ui}`, `watcher/{body,hunt,ui}` ...                                                                     |
| `visit/`       | One chapter per folder; each splits into groups of what it does (`street/{plunge,rail,town}`, `arcade/{play,look,ui}`)                                                                       |
| `player/`      | The visitor's body (docs/features/player.md)                                                                                                                                                 |
| `resume/`      | `ui/{sections,lab}` (the page and nav at its root), `rules/`, `viz/{pipeline,platform}`: the plain page, its terminal and its two sim views                                                  |
| `app/`         | `game/`, `audio/`, `stage/`, `host/` (the 3D host; `arrival/`, `visor/`), `screens/`, `admin/`                                                                                               |

## Rules (each is a test)

- **At most 12 source files in a folder** (`.ts`, `.svelte`; tests and stories not counted); more means a group named for what its files do, never `util`, `misc`, `parts`.
- **A file name means one thing** across `src/lib`; only the role files (`index`, `messages`, `ui`, `world`, `serve`, `stages`) repeat. A clash is renamed with its unit's noun (`arcade-lights.ts`, `street-lamps.ts`).
- **Stories and exhibits live in `_stories/`** of the unit they show; the game never imports them. Tests sit beside their file.
- **Doors stay at the unit root**: `index.ts`, `ui.ts`, `world.ts` re-export from the groups, so outside imports do not change. Groups are one deep and never imported from outside.
- **Peers talk over the buses, not by import.** Units of one layer (`kit`, `sims`, `player`, the city's parts) may import only the `PEERS` edges in `scripts/dependency-cruiser.mjs` (about a dozen; no loops: `CYCLES` is empty, a new one fails the test). A new edge fails `pnpm depcruise`; send a command or event through `messages.ts` instead, or ask the owner.
- Imports are `#lib/...`; `./x` only inside one folder, never `../`.

## Where does a new file go?

| It is                                   | Put it in                                                   |
| --------------------------------------- | ----------------------------------------------------------- |
| A rule, table or machine of one chapter | that chapter, in the group of what it does                  |
| Something several chapters need         | `kit/<unit>/`                                               |
| A thing in the world seen in two places | `environment/` at its level (`base`, `compound`, `complex`) |
| A story, exhibit or its docs            | `_stories/` beside what it shows                            |
| A screen                                | the unit's `ui/` (or `ui.ts` door)                          |

## Gotchas

- Moving a file: `git mv`, then fix every `#lib/...` import, `new URL(...)` (workers), globs, `docs/` links and `scripts/` paths. `pnpm verify` finds a missed one.
- The generated stories (`WRITE_STORIES=1 INTEGRATION=1 pnpm vitest --run src/lib/exhibits.test.ts`) copy paths into their text; rewrite them after a move.
- A unit with a `world.ts` door and a `world/` group both exist: `#lib/x/world` is the file.
