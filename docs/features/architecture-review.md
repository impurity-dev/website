# Architecture review: evidence

[Documents](../README.md) · Summary: [QUALITY.md](../QUALITY.md)

Line links, checked against the source on 2026-12-17. Findings only; the god-class cuts below were made by plan 04 (2026-12-18), so their line links are of the file as it was.

## God classes

| Class           | Seam to cut along                                                                                                                                                                                | Tests                                 |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------- |
| Synth           | `play` switch ([synth.ts:683](../../src/lib/kit/audio/synth/synth.ts#L683), `switch` at [:687](../../src/lib/kit/audio/synth/synth.ts#L687)) to an `EFFECTS` table, one file per `EFFECT_FAMILY` | `synth.test.ts`, `audio.test.ts`      |
| CityRealm       | atmosphere (fog, lanterns, searchlights), watch (eye, lid), rig (poses), markers (sights, pick)                                                                                                  | `metropolis.test.ts`, `towns.test.ts` |
| Story           | content tables (`story.ts` 40-340) to `lines.ts`; chase and quick-time to `chase.ts`; tips to `tips.ts`                                                                                          | `story.test.ts`, `fight.test.ts`      |
| StreetSet       | ride and bridge staging, fight effects, lamps                                                                                                                                                    | `street-set.test.ts`                  |
| WorldHost       | intro and arrival, jump, parallax (`onUpdate` is already a system list: [app.md](app.md#the-frame))                                                                                              | `entry.test.ts`                       |
| shell-fs        | one factory of ~18 commands to nav, proc, misc ([shell-fs.ts:96](../../src/lib/kit/shell/commands/shell-fs.ts#L96) helpers)                                                                      | `shell-fs.test.ts` (371 lines)        |
| arcade interior | structure, cabinets, props, people                                                                                                                                                               | none: add a block-count test first    |

The `Svelte` giants (`ResumePage` 1032, `Visor` 746, `PipelineView` 750) are mostly CSS and markup;
split into components last.

## Singletons and module state

**Done (plan 03):** every row below is now a token provided in `app/game/services.ts`; the table is what
the audit found. Only the memo globals after it remain.

| Singleton                                                                                                                                                                   | Notes                                                                                                                                                                                                                                                                                    |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [story](../../src/lib/visit/story/story.ts#L1474)                                                                                                                           | imported by Svelte (`Comms.svelte:8`, `Terminal.svelte:11`)                                                                                                                                                                                                                              |
| [avatar](../../src/lib/visit/city/metropolis/life/avatar.ts#L24)                                                                                                            | injected into `serveCity` ([director.ts:203](../../src/lib/app/game/game.ts#L203)) yet also imported at [:23](../../src/lib/app/game/game.ts#L23), [:164](../../src/lib/app/game/game.ts#L164), [:473](../../src/lib/app/game/game.ts#L473), [:516](../../src/lib/app/game/game.ts#L516) |
| [sound](../../src/lib/kit/audio/engine.ts#L349)                                                                                                                             |                                                                                                                                                                                                                                                                                          |
| [fleet](../../src/lib/kit/watcher/body/drone-fleet.ts#L18), [services](../../src/lib/kit/watcher/watcher-services.ts#L14), [watcher](../../src/lib/kit/watcher/store.ts#L9) | `entry.ts` calls `services.tick` directly                                                                                                                                                                                                                                                |
| [collection](../../src/lib/kit/rewards/inventory.ts#L95), [wrist](../../src/lib/player/wrist/index.ts#L10)                                                                  |                                                                                                                                                                                                                                                                                          |
| [blackout](../../src/lib/visit/blackout/blackout-game.ts#L296), [live](../../src/lib/sims/system/live.ts#L219), [mapView](../../src/lib/sims/topology/view.ts#L31)          |                                                                                                                                                                                                                                                                                          |
| [experience](../../src/lib/app/index.ts#L11), [scans](../../src/lib/kit/identity/verify.ts#L27)                                                                             |                                                                                                                                                                                                                                                                                          |

Memo globals (pure, derived from constants, so lower risk): [zones.ts:72](../../src/lib/visit/city/ambush/zones.ts#L72),
[nav.ts:78](../../src/lib/visit/city/metropolis/nav/nav.ts#L78), [:551](../../src/lib/visit/city/metropolis/nav/nav.ts#L551),
[:559](../../src/lib/visit/city/metropolis/nav/nav.ts#L559), [rampart.ts:404](../../src/lib/visit/city/metropolis/skyline/rampart.ts#L404).
The `avatar` singleton sits on `nav.ts`'s `grid` and `meshed`.

## Rule gaps

Closed (2026-12-18):

| Rule                               | Now                                                                                                                                                                                                                                                             |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Teardown through the manager       | `Stage` is a `Lifecycle`: the engine is let go by `ownSubscriber` however far it got; each mount's `Session` owns the engine stop and the scene (`seal`). `PlaceRealm` already owned `hunt` and `fight`.                                                        |
| Class, not a function of functions | `Voice` (`kit/audio/synth/synth.ts`) is what `warp`, `ride`, `depart` return. `Shaders.exhibits.ts:71` stays: a story fixture.                                                                                                                                  |
| Machine, not a loose flag          | None earns a machine. `hushed` (`app/audio/sound.ts`) is a guard against a second leap, its timer now owned. `gone` (`arrival.ts`) and `live` (`gpu-check.ts`) are cancel tokens set by teardown. `terrain.ts` `moved` is a loop accumulator. `asRoot` is gone. |
| Casts                              | `state-machine.ts` registers `this` as a `RunningMachine` (no cast); `admin/live.ts` narrows with `forceable`. `player/head/cues.ts` keeps one cast, with its reason: a table of cues of every event.                                                           |
| Rules through buses                | `kit/watcher` imports its rule table directly: data, fine.                                                                                                                                                                                                      |
| Dead exports                       | An export only its own file uses is un-exported (about 250); `knip` now fails a new one. A unit's `index.ts` door may offer what nothing imports.                                                                                                               |

Checked and fine (the first scan said otherwise): the `DisposableManager` use in `body.ts`, `neon.ts`,
`throat.ts`, `rift.ts`, `safehouse.ts` and `set.ts`; `LocaleMachine` is a `StateMachine`.

## Duplicates

| What                        | Where                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| shell `ok`                  | [commands.ts:43](../../src/lib/kit/shell/commands/commands.ts#L43), [shell-fs.ts:96](../../src/lib/kit/shell/commands/shell-fs.ts#L96), [pipeline-commands.ts:23](../../src/lib/resume/rules/pipeline-commands.ts#L23), [platform-commands.ts:7](../../src/lib/resume/rules/platform-commands.ts#L7), [resume-commands.ts:35](../../src/lib/resume/rules/resume-commands.ts#L35)                                                                                                                                                                                                                                                                                                                                                                         |
| `clamp01`                   | [cameras/director.ts:6](../../src/lib/engine/cameras/director.ts#L6), [acts.ts:75](../../src/lib/player/body/acts.ts#L75), [legs.ts:121](../../src/lib/player/body/legs.ts#L121), [plunge.ts:62](../../src/lib/visit/street/plunge/plunge.ts#L62)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `smoothstep`                | [transition.ts:156](../../src/lib/engine/scene/transition.ts#L156), [turn.ts:27](../../src/lib/engine/effects/turn.ts#L27)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `wrap`                      | [groove.ts:150](../../src/lib/kit/audio/synth/groove.ts#L150), [theme.ts:29](../../src/lib/kit/audio/beds/theme.ts#L29)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| seed to rng                 | [rampart.ts:209](../../src/lib/visit/city/metropolis/skyline/rampart.ts#L209), [:236](../../src/lib/visit/city/metropolis/skyline/rampart.ts#L236), [:280](../../src/lib/visit/city/metropolis/skyline/rampart.ts#L280), [:336](../../src/lib/visit/city/metropolis/skyline/rampart.ts#L336), [facade.ts:129](../../src/lib/engine/voxels/facade.ts#L129), [:391](../../src/lib/engine/voxels/facade.ts#L391)                                                                                                                                                                                                                                                                                                                                            |
| reduced-motion `matchMedia` | TypeScript: [director.ts:93](../../src/lib/app/game/game.ts#L93), [entry.ts:73](../../src/lib/app/host/host.ts#L73), [arrival.ts:70](../../src/lib/app/screens/chooser/arrival.ts#L70), [departure.ts:38](../../src/lib/app/screens/chooser/departure.ts#L38), [metropolis.ts:1018](../../src/lib/visit/city/metropolis/metropolis.ts#L1018), [:1248](../../src/lib/visit/city/metropolis/metropolis.ts#L1248), [arcade-set.ts:106](../../src/lib/visit/arcade/look/arcade-set.ts#L106), [set.ts:318](../../src/lib/visit/street/street-set.ts#L318), [safehouse.ts:34](../../src/lib/visit/later/safehouse.ts#L34). Svelte: another 11 (`Comms`, `Breach`, `Dive`, `Face`, `Avatar`, `HexField`, `HexWave`, `PipelineView`, `PlatformView`, `Viewport`) |

Home for each: `engine/math` for ease and `core/data/rng` for seed (kit and visit may import it), `kit/shell/result.ts` for
`ok`, `fail`, `flags`, `core` for one `Settings` (reduced motion), passed in.

## Per-frame allocation

[metropolis.ts:1324](../../src/lib/visit/city/metropolis/metropolis.ts#L1324) and [:1325](../../src/lib/visit/city/metropolis/metropolis.ts#L1325)
(`districts.map(...).find`), [:1332](../../src/lib/visit/city/metropolis/metropolis.ts#L1332) (`DOORS.map`),
[:1343](../../src/lib/visit/city/metropolis/metropolis.ts#L1343) (spread and map), [:1387](../../src/lib/visit/city/metropolis/metropolis.ts#L1387)
(`[...near].sort().join()` each frame), [entry.ts:559](../../src/lib/app/host/host.ts#L559) and
[:614](../../src/lib/app/host/host.ts#L614) (a closure per `perf.time`). Not audited: `kit/` and
`visit/street` frame code.

## Tests, docs, tooling

- About 215 source files have no sibling test; most: `visit/street` 29, `visit/city/metropolis` 21,
  `visit/arcade` 16, `engine/voxels` 9. Some are covered by a folder-level test.
- Dead plan links: [watcher.md:4](watcher.md#L4), [sound-and-mood.md:77](sound-and-mood.md#L77),
  [city.md:3](city.md#L3) and [:104](city.md#L104), [machines/city.md:163](../machines/city.md#L163),
  [README.md:6](../README.md#L6).
- Unused scripts (since deleted, 2026-12-18): `audition-page.js`, `capture-wards.mjs`. Generated
  `visit/city/metropolis/_stories/CityStructures.stories.svelte` is 544 KB. `vitest-browser-svelte` has no import found.

## Package consistency (plan 09, 2026-12-17)

Checked by `scripts/dependency-cruiser.mjs` (layers, chapters, doors, no Babylon in a door) and ESLint (`no-restricted-imports`). The rest of the old `the shape of a unit` test (an `index.ts` per unit, `ui.ts` exactly when it has screens, groups one folder deep, role names) is by review now.

| Finding before                                                                          | Now                                                                                                                                                                                                                                                                                      |
| --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 177 `../` imports (engine, sims, app, core); two import styles                          | `#lib/...` everywhere; `../` is a lint error in `src/lib` (tests and stories excepted)                                                                                                                                                                                                   |
| No `index.ts`: `kit/hexfield`, `kit/menu`, `visit/city`, `visit/city/places`            | Added; `visit/city/index.ts` shows only the parts' message types                                                                                                                                                                                                                         |
| `world.ts` in `sims/system`, `visit/city/hub` held no 3D; street `stages.ts` no machine | `cluster.ts` (`Cluster`), `box.ts` (`HubBox`), `plunge-stages.ts`; the test pins role names                                                                                                                                                                                              |
| `FIGHT_FLOOR` (a number) came from `places/world.ts`, pulling 3D into the director      | In `places/index.ts`                                                                                                                                                                                                                                                                     |
| Three flat folders of 56 to 96 files                                                    | Groups: `street/{folk,ways,signage,buildings,fx}`, `metropolis/{wards,skyline,weather}`, `arcade/{cabinets,room}`                                                                                                                                                                        |
| `realm` a folder and a type                                                             | Folder `visit/city/metropolis`; `Realm` is only the engine's scene                                                                                                                                                                                                                       |
| Same word, two jobs                                                                     | `street/set.ts` is `street-set.ts`; `menu.ts` is `stall-menus.ts`; `Signs` is `Vitals`; `WorldLabels` is `PlaceLabels`; `alley`/`alleys` are `chase-alley`/`side-alleys`; `figure`/`figures` are `figure-voxels`/`jointed-figures`; `wave.ts` is `wave-spec.ts`; `generate*` is `build*` |

Kept on purpose: `holograms`, `traffic`, `layout`, `sounds`, `theme`, `signs` in more than one unit
(each is that unit's own on one shared engine idea, never imported across units); `waves.ts` (the
table) beside `wave-spec.ts`; `serve*` and `build*` already matched their meaning.

The 800 hand-planted bugs (`scripts/mutations.mjs`) are gone: StrykerJS generates mutants instead.

## Constructor props (done 2026-12-17)

Every class is built from nothing or one `<Class>Props`, held as `private readonly props`;
ESLint fails a constructor of more than one parameter. Defaults come from
`withDefaults(props, DEFAULTS)` (`core/lifecycle/props.ts`); `?` stays only where absent means something.

- Environment comes in through a service passed in, never an imported reader: `Settings`
  (`core/runtime/settings.ts`), `KeyValueStore` (`core/data/storage.ts`: `browserStorage`, `MemoryStore`), fonts
  (`Arrival.fontsReady`, `NeonSigns.loadFace`). Tests hand in a fake.
- A callback that only reads a value is replaced by that value's owner (`watcher`, `scans`, `network`,
  `cluster`, `world`, the shell host's getters, `app/game/outage-desk.ts`). Functions stay for events,
  commands and sources (`onLap`, `show`, `setOff`, `random`, `createContext`, `zones`).
- A class with a static `create` has a public constructor taking the loaded parts, so a test builds one
  without the load.

## Why not an ECS

Asked 2026-12-17, answered no. The actors are few and different (realms, the Watcher, arms,
portals), so there is little component data to query; the cost is on the GPU; and state already
lives in machines and buses. The frame is an ordered `SystemList` and realms are capabilities
instead ([app.md](app.md#the-frame)). Revisit for hundreds of CPU-simulated agents in one realm.

## Loose tables (plan 10)

Counted once by regex over non-test `src` (no longer guarded): `Map<string` **87 → 2**
(the two inside `Registry` and `Tally`), `Record<string` **152 → 146**.

| Was                                                                                                                              | Is                                                                  |
| -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| realms, knobs, graph nodes, rows, mounts, modes, places, wires, streets, jobs, leases, facts, containers, apps, instances, store | `Registry<T>`                                                       |
| `things`/`heat`/`pinged`, `reach`, `waves`, `cursor`/`sent`/`probed`, `low`, `since`, `owed`, `load`, `asked`, `played`, `looks` | `Tally` (`heat` eases, `pinged` decays)                             |
| `nav.ts` grid (3D), `walkways` bins, facade window lights                                                                        | `CellGrid3` / `CellGrid`                                            |
| face `cache`/`bases`                                                                                                             | `Memo`                                                              |
| `rising` (ways)                                                                                                                  | `Registry<WayState>`                                                |
| `OF_BEAT`, `BEAT_SOUNDS`, `story.beat`                                                                                           | `Partial<Record<BeatId, …>>`; the beat event is `BeatId` throughout |

The sims' old `Registry` actor is now `ServiceRegistry`. What `Record<string` remains, by kind:

| Kind                                                                | Count | Why left                                                                                                                                                               |
| ------------------------------------------------------------------- | ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Record<string, never>`: a message with no payload                  | 12    | the bus contract                                                                                                                                                       |
| `T extends Record<string, unknown>` bound, hook cast                | 11    | generic bound, not a table                                                                                                                                             |
| `satisfies Record<string, X>` on a literal                          | 13    | checks values; keys stay inferred                                                                                                                                      |
| Handler tables of the shell and the lab (`Record<string, Command>`) | 26    | keyed by what is typed; CODEQUALITY: a table of handlers is data                                                                                                       |
| JSON shapes and data (`content/`, CRDT state, health snapshots)     | 20    | shape of data, not state on an object                                                                                                                                  |
| Locals built and returned in one function                           | 5     | `build*` rule                                                                                                                                                          |
| Constant tables keyed by text (see below)                           | 18    | (105 now, less the 87 of the rows above, which did not change) the keys are typed words, file names or paths: free text, narrowed with a guard where they meet a union |

## Typed ids (plan 11)

`Record<string` in non-test `src`: **146 → 105** (the count was no longer guarded; counted once by regex).
Each family is one union, made once, with the tables keyed by it; a typo in a key fails `pnpm check`.

| Union                                          | Made in                                                                              | Keys                                                                                         |
| ---------------------------------------------- | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| `DeedVerb`                                     | `kit/explore/explore-place.ts`                                                       | `FIGHT_SOUNDS`, `BLOW_SOUNDS`, `ARM_DEEDS`, `COMES` (`ACTS` is `ActWord`: typed words)       |
| `Speaker`, `BeatId`, `AttackId`, `SectionId`   | `content/` (`speakers`, `beats`, `attacks`, `locations`)                             | voices, designs, `TOLD_BY_*`, `BUILDINGS`, door shapes and mouths, `fs` sections             |
| `LiveCabinet`, `Stand`, `SignId`, `SignTone`   | `arcade/room`, `street/buildings`, `street/signage`                                  | `DEMOS`, `ATTRACT`, `OF_STAND`, `ARCADE_SIGNS`, `TONES`                                      |
| `ChaseWay`                                     | `street/ways/chase.ts` (`CHASE_WAYS`)                                                | `RUNS`, `RUN_WAYS`, `WAY_AIMS`, `PARKOUR`, `SIGHTS`, `BLOCKS`, `Advice`, `tones`, `replies`  |
| `CityWay`                                      | `metropolis/nav.ts` (`WAYS`)                                                         | `rising`, `wayTiles`, `Metropolis.ways`, `Chapter.way`, the hub's `waves` (`Tally<CityWay>`) |
| `AppName`, `ServiceId`, `EventKind`, `ThemeId` | `sims/system/services/fleet/fleet.ts`, `sims/topology`, `kit/shell/themes/themes.ts` | `APP_COLOURS`, `KIND_COLOURS`, the event colour tables, `Env.load`, `Endpoints`, `ALIASES`   |

- **Text stays text, narrowed once.** `cd` words, `choices`, a deed's `thing` and a story `Station` are
  free text; a guard (`isChaseWay`, `isAppName`, `isSectionId`, `wordOfRun`) or a `Map` made from the typed
  table is where they meet a union. No lookup is cast.
- `tableOf` and `entriesOf` (`core/data/table.ts`) make and read a complete `Record<K, V>`; the one cast is inside.
  `Tally<K>` is generic over its key (default `string`).
- **Left as text, on purpose:** `ChunkId` (shader chunks and stages are keyed by the file paths `import.meta.glob`
  gives), `MEMORIES`/`SLOTS` (file names), `NAMES` and `HOW_TO` (carried items and typed words), `UNITS`,
  `CAUSEWAY_FILES`, `STATIC_FILES`, `MAN`, `DROP`/`ANYWHERE` (typed words and paths), `CODE` (a character),
  `INTO` (admin text), `vv` and `merge.ts` (data by node id), `LEAKS`, `GLYPH_ROWS`, `merge KINDS`, the
  handler tables.
- A test that used an id that did not exist was fixed to a real one: a deed `look`, an arm deed `cat`, a speaker `nobody`.

## Shared interfaces: rescan (plan 08, 2026-12-18)

Method names counted across classes, then read. An interface is added only where two or more callers
take it as a type (a list, a registry, a director).

| Member               | Classes | Verdict                                                                                                                                 |
| -------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `dispose`            | 52      | `DisposableManager` and `Lifecycle` already.                                                                                            |
| `update(dt)`, `tick` | 70      | `Tickable` (`core/machine/tickable.ts`) already, held by every `SystemList`; the rest are called by name from one owner.                |
| `reset`              | 28      | Not worth one: one director (`Game.fresh`) calls seven by name, in an order that matters (`blackout.close`, `watcher.restore`).         |
| `start` / `stop`     | 27      | `Part` (`core/machine/state-machine.ts`) already, what a `State` holds as its child; the rest are lifecycles of single owners.          |
| `snapshot`           | 13      | Not worth one: each returns its own shape, and no list or registry takes them as a type.                                                |
| `machines()`         | 4       | Not worth one: only `Game` and `partMachines` feed the map, as `Mount[]`.                                                               |
| `locate`             | 4       | `Realm` already.                                                                                                                        |
| `save` / `load`      | 3       | `Repository` base class already; `Watcher`'s own are its private persistence.                                                           |
| `load()` + `state`   | new     | `Loadable` (`core/machine/loadable.ts`), a machine: fonts, GPU answer, viewport code, cubes, scenery, citadel stone, sign face, engine. |
