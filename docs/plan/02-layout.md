---
status: inprogress
priority: 2
summary: Make src/lib readable at a glance - sub-folders by role inside every big unit, one meaning per folder name, no loose files in app/core, tests and stories beside code in a fixed place, plus an environment layer of reusable base / compound / complex objects driven from outside.
feature: features/app.md
---

# Layout: a `src/lib` a stranger can navigate

## Goal

Owner, 2026-12-20: the directory layout is "nearly impossible to understand" and needs a severe fix. The
layer rules (`scripts/dependency-cruiser.mjs`) are sound; the **folders inside the layers** are not. Nothing
about behaviour changes: this plan moves files and renames folders so that the path tells you what a file is.

### What is wrong (measured 2026-12-20)

| Problem                                                     | Evidence                                                                                                                                                                                                                                                                                    |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Flat dumps, rules mixed with 3D, screens, stories and tests | `visit/street` 32 source + 24 tests + 6 stories/exhibits side by side; `visit/arcade` 27; `app/world` 35; `kit/audio` 27 (+26 tests, `effects-*.ts` x5); `kit/watcher` 32; `core` 27 (machine, buses, rng, storage, scope, tally, table ... one pile); `app/` root 21 loose files.          |
| Tests double the file count                                 | About half of all files are `*.test.ts` in the same folder, so `ls` hides the code. 170 files in `visit/city`, 132 in `visit/street`.                                                                                                                                                       |
| Same name, different thing                                  | `era.ts` (`app/world`, `metropolis`), `intro.ts` (same two), `slots.ts` (`metropolis`, `places`), `holograms.ts` (`engine/effects`, `metropolis`), `skyline` (`engine/scene`, `metropolis/skyline`), `rng.ts` and `disposable.ts` (`core`, `engine/shared`), `Structures.*` in four places. |
| Layer names do not say what they hold                       | `kit` ("game parts shared by chapters") holds the audio engine, the terminal, the watcher AI, the wrist deck and the face: a grab-bag. `sims` holds two simulators and `viz`, the UI for them. `app/world` is the 3D host, yet `world.ts` means "Babylon" everywhere else.                  |
| Depth is uneven                                             | `visit/city/metropolis/wards/...` is 4 deep, `kit/atlas` is 2 files. No rule says when a folder splits.                                                                                                                                                                                     |
| Roles are by suffix, not by place                           | `*.stories.svelte`, `*.exhibits.ts`, `*.exhibits.shaders.stories.svelte`, `*-set.ts`, `*-parts.ts`, `*-machine.ts`, `*.worker.ts` all mixed with the rules they show.                                                                                                                       |

## Spec

### Principles (every folder moved is held to these)

1. **A path answers "what is it?" before the file is opened.** Inside a unit, role sub-folders, always the
   same names: `rules/` (pure, seeded: tables, math, machines), `world/` (Babylon: sets, meshes, effects),
   `ui/` (Svelte and its CSS), `sound/` if the unit has its own, `_stories/` (stories and exhibits).
   The doors stay `index.ts`, `ui.ts`, `world.ts` at the unit root and re-export from those sub-folders, so
   `import` paths outside a unit do not change.
2. **No loose pile.** A folder holds at most about 12 source files (tests and stories not counted); more
   means a sub-folder named for what the files do, not `misc`, `util`, `parts`.
3. **One meaning per name** across `src/lib`: a file name is unique unless the files are the same thing
   (`index.ts`, `messages.ts`, `ui.ts`, `world.ts`, `serve.ts`, `stages.ts`). Duplicates above are renamed
   (`metropolis/era.ts` -> `era-look.ts` if it only styles; merge if it is the same value).
4. **Tests sit in a `__tests__`-free, predictable place.** Decision A below.
5. **A folder name is a noun the owner says out loud.** Decision B below.

### Decision A: where tests and stories live (owner picks; default in bold)

| Option                                                                           | For                                                  | Against                                  |
| -------------------------------------------------------------------------------- | ---------------------------------------------------- | ---------------------------------------- |
| **1. Beside the file, but under role folders** (`rules/x.ts`, `rules/x.test.ts`) | no import churn, AGENTS.md "tests beside code" holds | still doubles `ls` in a folder           |
| 2. A `tests/` sibling per unit mirroring the tree                                | `ls` shows only code                                 | every test import changes, mirrors drift |
| 3. Hide tests in the editor, keep as now                                         | zero work                                            | fixes none of the complaint              |

Default 1 plus **stories and exhibits move to `_stories/`** inside the unit (the one place that is not code).

### Decision B: the layers (owner picks; default in bold)

The layer graph (`core -> content -> engine -> kit -> visit -> app -> routes`, `sims`, `resume`) is **kept**;
plan 01 adds `player`. Only names and homes change:

| Today                             | Default (**keep the layer, split its dump by role**)                                                                                                                                                                         | Alternative                                                                                   |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `kit/*` (16 units, no theme)      | Keep `kit`; group units in the docs and `USES` by purpose: `kit/audio`, `kit/shell`, `kit/watcher` ... stay flat units, but each gets role sub-folders.                                                                      | Rename to `parts/` with groups (`parts/sound`, `parts/ai`): a bigger churn for the same gain. |
| `sims/viz`                        | Move to `resume/viz` (it is the résumé page's UI over `sims`; only `resume` and `kit` use it - verify with `rg "sims/viz"`). `sims` is then pure simulators.                                                                 | Leave.                                                                                        |
| `app/world`                       | Rename `app/host/` (it hosts the 3D world each frame); `world.ts` keeps meaning Babylon. Plan 01 empties part of it first.                                                                                                   | Leave.                                                                                        |
| `app/` root loose files (21)      | Group: `app/game/` (game, clock, loading, jump, enter, services), `app/audio/` (sound, audio-director, atmosphere, locale), `app/stage/` (stages, stage-machine, app-machine, messages), rest by use.                        | Leave.                                                                                        |
| `core/` (27 root + `messaging/`)  | `core/machine/` (state-machine, loadable*, state), `core/lifecycle/` (lifecycle, disposable, scope*, registry, make, memo), `core/data/` (rng, table, tally, cell-grid, storage, repository, time), `core/messaging/` stays. | Leave.                                                                                        |
| `engine/shared` duplicates `core` | Merge `rng`, `disposable`: engine imports `core`. Keep only maths (`ease`, `math`, `noise`, `vec3`) as `engine/math/`.                                                                                                       | Leave.                                                                                        |

Moves of anything an owner rule names (`AGENTS.md` layout table) are mirrored there in the same change.

### Owner's answers (2026-12-20)

Decisions A and B: **the defaults above stand** (tests beside code under role folders, stories in
`_stories/`; keep the layers, split dumps by role, `sims/viz` -> `resume/viz`, `app/world` -> `app/host`,
merge `engine/shared` duplicates into `core`). The four tiny `kit` units (`atlas`, `link`, `puzzle`,
`stealth`) are **kept** unless a later task finds a reason; ask before folding any. The environment layer
below is **added to this plan** (not a separate plan), the owner having said yes to: a layer, kind folders
inside each level, `engine/voxels` stays as primitives.

### The environment layer (new)

Owner, 2026-12-20: a folder of reusable environmental objects (signs, buildings, lamps) as a hierarchy of
building blocks: **base**, **compound**, **complex**. Today these are defined in `visit/street/{buildings,
signage,ways}`, `visit/arcade/{signs,lights}`, `visit/city/metropolis/{city-parts,district,pods,holograms}`
and `engine/voxels/{facade,town,surroundings,shapes}`, and chapters rebuild the same things.

```mermaid
flowchart LR
  core --> content --> engine --> environment --> kit --> visit
  subgraph environment
    base --> compound --> complex
  end
  visit -. "places and drives" .-> environment
```

`environment` imports `core` and `engine` only. `kit` and `visit` import it. It never imports a chapter,
`kit`, `content` text or any story.

```
src/lib/environment/
├─ index.ts  world.ts      doors (rules, Babylon); contracts are exported from index.ts
├─ control/                the generic interfaces (below); imports nothing else in environment
├─ base/                   one thing, no parts
│  ├─ signs/  lights/  structure/ (wall, floor, roof-slab, pillar, window, door, stairs)
│  └─ props/ (crate, bench, vent, pipe, antenna, cable)  surface/ (paving, road, grating)
├─ compound/               a few base objects fixed together, with named anchors
│  └─ storefront/  lamp-post/  stall/  rooftop/  furniture/
├─ complex/                compounds arranged into a place-sized thing
│  └─ building/  block/  alley/  plaza/  district/
└─ _stories/               one exhibit per object: the whole kit browsable in Storybook
```

**Rules of the hierarchy** (guard test and depcruise enforce 1 and 2):

1. **Imports go down only.** `base` imports nothing from `compound` or `complex`; `compound` imports
   `base` (and `control`); `complex` imports both. No sideways import between sibling kind folders: shared
   code goes down a level or into `control`.
2. **An object knows nothing of where it is used.** No chapter, story, quest, beat, ward, `content/` text,
   bus message or `Settings` inside `environment`. Text, palette and look are parameters.
3. **Logic is co-located in the object's own file.** One object, one class, one file (plus its test): the
   parameters, the seeded build, its Babylon meshes and lights, its teardown through `DisposableManager`,
   and its own per-frame behaviour all live there. No `rules/` vs `world/` split for these objects, and
   no logic spread into a chapter file. (This is the one place the pure-rules/3D split of `visit/` is not
   applied: the seeded build is still a pure method, tested without Babylon; see Gotchas.)
4. **Position and behaviour are raw and generic.** An object holds a plain transform
   (`{ position: Vec3; rotation: Vec3; scale: Vec3 }`, the `engine/math` vector type) and nothing about
   context: no "street coordinates", no "the arcade's door". Compounds expose **named anchors**
   (`door`, `sign`, `roof`) as transforms; callers attach by anchor and never reach into parts.
5. **Behaviour is driven from outside through generic control interfaces** in `environment/control/`, small
   and domain-free. An object implements the ones that apply; a chapter, `kit` unit or controller reads
   the interface, never the class:

    | Interface    | Shape                                                                      | Example use                              |
    | ------------ | -------------------------------------------------------------------------- | ---------------------------------------- |
    | `Placeable`  | `place(transform)`, `readonly transform`                                   | a chapter puts a storefront on a plot    |
    | `Switchable` | `set(on: boolean)`                                                         | a lamp, a neon sign, a door light        |
    | `Tintable`   | `tint(palette: PaletteRef)`                                                | a ward recolours a sign                  |
    | `Tickable`   | `tick(dt)` (`core/machine/tickable.ts`)                                    | flicker, scroll, sway                    |
    | `Tunable`    | `channels: ReadonlyMap<string, Channel>`; `Channel = { min, max, set(v) }` | `intensity`, `open`, `damage`, `flicker` |
    | `Anchored`   | `anchor(name): Transform`                                                  | attach a hologram to a sign              |
    | `Disposable` | `dispose()`                                                                | `DisposableManager` owns it              |

    `Tunable` is the general door: any influence is "write a number to a named channel", so no new method per
    behaviour. Channel names are plain strings declared by the object, documented in its file.

6. **Controllers live outside.** Who sets `intensity` and when is decided in a chapter or `kit` unit that
   listens on the buses (events in, `set` calls out). An object never subscribes to a bus, never reads a
   machine state and never calls up. This is how "behaviour controlled outside" meets the AGENTS rule
   "change things over the buses".
   **Interfaces are about the object, never its surroundings** (owner, 2026-12-20: "generic to the object to
   allow extension, but closed off from knowing about the outside files"):

    - An interface is named for what the object can do or be (`Switchable`, `Tunable`), in the object's own
      vocabulary. It never names a caller (`ChapterLights`, `StreetSign`), a game concept, or a type from
      `visit`, `kit`, `content` or `app`. Its parameters and results are plain values (`number`, `boolean`,
      `Vec3`, `Transform`, `string` ids) or other `environment` types.
    - **Closed to the outside, open to extension.** An object is not edited to add a use. Callers extend
      it by implementing an interface themselves, by composing objects, or by setting channels. No
      `if (chapter === 'arcade')`, no flag added for one caller, no subclass living in a chapter.
    - **When an object needs something from outside** (a clock, a random source, a palette, an event to
      react to) it declares the small interface it needs next to itself and takes an implementation in its
      `XProps`; the outside adapts to the object, never the reverse. Prefer `Tickable` input and `Channel`
      writes over callbacks into game code.
    - A new interface needs two unrelated objects that use it, or it stays inside that object's file.
      The guard test fails an `environment` file whose imports reach outside `core`, `engine` and
      `environment`.

7. **Variants are params, not copies:** `new Storefront({ kind: 'cafe' })`, not `cafe.ts` beside `shop.ts`.
8. **Promotion rule:** an object used by one chapter stays there until a second needs it, then it moves into
   `environment`. Nothing goes in on speculation.

**Every object file** follows the class convention (`private readonly props: XProps`), takes seed and params,
and exports its `XProps`. Exhibits (`_stories/`) render each object alone through the generic interfaces only,
which proves the contract: if a story needs a chapter, the object knows too much.

**Migration map**

| From                                                                                    | To                                                          |
| --------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `engine/voxels/{facade,shapes,block,font}`                                              | stay in `engine` (primitives); `base/` builds on them       |
| `visit/arcade/{signs,lights}`, `visit/street/signage/ads`                               | `base/signs`, `base/lights`                                 |
| `visit/street/buildings/{stands,cafe,furniture,roofs}`                                  | `compound/`                                                 |
| `visit/street/buildings/{buildings,side-alleys,chase-alley}`                            | `complex/building`, `complex/alley`                         |
| `visit/street/ways/*`                                                                   | `base/surface`, `complex/block`                             |
| `engine/voxels/{town,surroundings}`, `visit/city/metropolis/{city-parts,district,pods}` | `complex/district`                                          |
| `holograms` (`engine/effects`, `metropolis`)                                            | one hologram object in `base/signs`; effects stay in engine |

Chapter-only files stay: the street's `layout`, `plunge`, `station`; the arcade's `acts`. Where a thing sits
and what it says is the chapter's job; what it is and how it can be influenced is the environment's.

**Gotchas:** (a) Owner confirmed this is fine (2026-12-20). AGENTS says "rules are pure and seeded, 3D reads them" and "no Babylon in a door": inside
`environment` each object file may import `@babylonjs/lite`, but `environment/index.ts` re-exports only
rules-side types and builders that run without Babylon; `world.ts` re-exports the Babylon-creating classes.
depcruise keeps the existing door rule. AGENTS.md is updated in the same change. (b) The seeded build must
stay a pure method on the class so a unit test needs no GPU. (c) `Tunable` channels are strings: a typo is a
silent no-op, so `set` on an unknown channel throws in tests and logs in the game.

### The map this plan produces (shape of a big unit; `visit/street` as the example)

```mermaid
flowchart LR
  street["visit/street/"] --> idx["index.ts, ui.ts, world.ts (doors)"]
  street --> rules["rules/ layout, plunge, station, approach, holes ..."]
  street --> world3["world/ street-set, cubes (+worker), sky, doors ..."]
  street --> groups["folk/ fx/ (buildings, signage, ways move to environment/)"]
  street --> sounds["sound/ sounds.ts"]
  street --> st["_stories/ Street, Structures, exhibits"]
```

### What is explicitly not changed

Behaviour, layer edges, chapter `CROSSINGS`, the door rule (`index|ui|world`), import alias `#lib/...`,
file contents beyond imports and the few renames above, the `docs/` tree.

## Tasks

Do them in this order: each is one commit-sized change that leaves `pnpm check` and `pnpm test:changed`
green. Use `git mv` so history follows; fix imports with one script kept in the scratchpad (deleted after).

- [x] 1. **Inventory and the decisions.** Decisions A, B and the environment layer are answered (see
      "Owner's answers"); recheck the inventory against the tree. Produce `docs/features/layout.md` (Mermaid first, under
      100 lines): the folder map, the role names, the "where does a new file go" table.
- [x] 2. **The guard first.** `src/lib/architecture.test.ts` (or the existing architecture test): fails on
      a folder over 12 source files, on a duplicate non-role file name, on a role folder name not in the
      allowed list, and on an `environment` import that goes up or sideways (rules 1 and 2 above). Start with the current violations listed in an allowlist that each later task shrinks to
      empty; `pnpm test` is green at every step.
- [x] 3. **`core/`** split per Decision B (`machine`, `lifecycle`, `data`, `messaging`); merge
      `engine/shared` duplicates. Imports are `#lib/core/...`: update every importer; keep `pnpm depcruise`
      clean. Test: existing core tests move with their files.
- [x] 4. **`app/`**: root loose files into `game/`, `audio/`, `stage/`; `world/` -> `host/` (after plan 01
      has moved the player parts, or coordinate: see Order). `app/index.ts` stays the door.
- [x] 5. **`kit/`**: role sub-folders in `audio` (`effects-*` into `effects/`, `synth`, `mixer`, `beds` ...
      grouped), `watcher`, `shell` (commands vs views vs themes), `identity`, `face`, `rewards`,
      `hexfield`. Doors unchanged. `kit/atlas`, `kit/link`, `kit/puzzle`, `kit/stealth` (2-3 files each):
      keep, or fold into a neighbour if the owner agrees (**ask**, do not drop).
- [x] 6. **`sims/`**: move `viz` to `resume/viz` (or leave per decision); `sims/system` root split into
      `cluster/` (raft, partition, network, group), `ops/` (alerts, audit, telemetry, vitals, workload,
      safety) and scenario files; `services/` stays.
- [ ] 7. **`environment/`** _(done: a to h for everything that exists in the game: `control`, signs, lights, props, structure (walls, window bays, balcony, fire escape, ledge, parapet, neon trim, side windows, air conditioner, drainpipe), surface, `Storefront`, `Rooftop`, `LampPost`, stall, vending, lanterns, `Frontage`, `Row`, `Alley`, `Surroundings`, a story for each. Open: a plaza (nothing in the game draws one: owner to say drop or build); before/after captures (not taken: the headless browser here does not draw the lattice shader, so the check was cube for cube instead, below))_ (before `visit/`, which then imports it). (a) Add the layer to
      `scripts/dependency-cruiser.mjs`: `core -> content -> engine -> environment -> kit`, plus the
      down-only rule across `base`/`compound`/`complex` and "imports only `core` and `engine`".
      (b) `control/`: the interfaces in the table, each with a test double and a test. (c) `base/`:
      signs, lights, structure, props, surface, moved per the migration map, each object a class with
      its logic in its own file, a raw transform and the control interfaces it fits. (d) `compound/`:
      storefront, lamp-post, stall, rooftop, furniture, with named anchors. (e) `complex/`: building,
      block, alley, plaza, district. (f) Replace each chapter's own copy with the shared object; the
      chapter keeps placement and a controller that sets channels from bus events. (g) `_stories/`: one
      exhibit per object using only the control interfaces. (h) `docs/features/environment.md`
      (Mermaid first, under 100 lines: levels, interfaces, channel names per object, how to add one).
      Behaviour must not change: capture the street, arcade and metropolis before and after at
      1600x900 and compare.
- [x] 8. **`visit/`**: each chapter into role folders per Principle 1: `street`, `arcade`, `story`,
      `city/{metropolis,places,hub,ambush}`, `blackout`, `breakin`, `later`. Stories and exhibits into
      `_stories/`. Rename the duplicate-named files (Principle 3).
- [x] 9. **`resume/`**: `ui/` (Svelte), `rules/` (lab, navigate, commands), `viz/` (if moved).
- [x] 10. **`engine/`**: `shaders/wgsl/chunks` is 108 files, mostly shaders: leave as data, but add a
      `README.md` and make sure its folder is exempt from the 12-file rule by name in the guard. Group
      `engine/effects` (15 files) by kind (`light`, `particles`, `surface`).
- [x] 11. **Config that names paths:** `scripts/dependency-cruiser.mjs` (`units`, door rules, `USES`),
      `vite.config.ts` coverage floors and globs, `knip.jsonc`, `eslint.config.js`, `.jscpd.json`,
      `scripts/stryker.config.mjs`, `.storybook` globs, `e2e/` imports, `.claude/skills/workflow/SKILL.md`.
- [x] 12. **Docs:** `AGENTS.md` layout section (keep under 150 lines; add the `environment` layer, its
      three levels and the "driven from outside" rule), every `docs/features/*.md` and
      `docs/machines/*.md` file list, `docs/features/architecture-review.md` line links (regenerate or mark
      as "of the file as it was"), `docs/README.md` row for `layout.md`. `pnpm docs` link check passes.
- [x] 13. **Empty the allowlist** from task 2, so the guard has no exceptions.

## Order and risk

- **The player layer is done** (owner, 2026-12-20): `app/world`, `engine/cameras`, `engine/viewmodel` and
  `kit/wrist` already moved into `src/lib/player/` (`docs/features/player.md`). Take the paths as they are now.
- One unit per commit; the game must `pnpm build` after each. The biggest risk is a missed non-import
  reference (globs, docs, workers `new URL(...)`, storybook, e2e): task 11 plus `pnpm verify` catch them.
- `environment/` (task 7) comes before `visit/` (task 8): chapters import the shared objects, so moving
  them first avoids moving a file twice.
- `*.worker.ts` files keep their suffix and folder-relative `new URL` paths: check each worker after a move.

## Verify

- After every task: `pnpm check`, `pnpm depcruise`, `pnpm vitest --run <folder moved>`, `pnpm test:changed`.
- The guard from task 2 is green with an empty allowlist.
- `rg "\.\./"` finds no new relative-up imports; `git diff -M --stat` shows only renames and import lines
  (reviewed with `git diff -M --find-copies-harder`: no content change besides imports).
- `pnpm verify` passes, then `pnpm build` and `pnpm preview` start and `/`, `/resume`, `/hack` load
  (captures at 1600x900 and 390x780, `--mute-audio`); then delete captures, the preview server and scratch scripts.
- By eye (owner): open `src/lib` in the editor and in each of `kit`, `visit/street`, `app`: say in one
  sentence what each folder is. If one cannot be named, the plan is not done.

## Review

Not written yet: this plan is `todo`.

## Not built

Any behaviour change; new layers other than `player` (plan 01) and `environment`; renaming `docs/`; merging or deleting units
without the owner's word; moving tests out of the folder of their code (unless Decision A says so).
