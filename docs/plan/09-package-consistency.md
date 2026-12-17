---
status: reviewing
priority: 9
summary: One shape for every unit, one import style, one vocabulary; split the three flat folders by theme.
feature: features/architecture-review.md
---

# Package consistency

## Goal

Owner, 2026-12-17: the package structure feels not well organized; naming, implementations and
packages should be consistent across all files. A scan the same day (summary in `Spec`) found the
rules right but unevenly kept: wrong lines in `AGENTS.md`, two import styles, units with and without
an entry point, three folders of 33 to 61 flat files, and one word used for several things.
Behaviour does not change; nothing the visitor sees moves.

Not here (they have plans): splitting god classes (`04-split-god-classes.md`), rule gaps
(`05-rule-gaps.md`), constructor props (`07-constructor-props.md`), tests for untested files (`06-docs-hygiene.md`).

## Spec

The choices below are the defaults the scan supports; the owner may change one before its task starts.

### 1. The unit shape

A _unit_ is a folder of `kit`, `sims`, `visit` (and each part of `city`). Outsiders see only what it
shows, through role files:

| File          | Holds                                                        | Required                                 |
| ------------- | ------------------------------------------------------------ | ---------------------------------------- |
| `index.ts`    | Rules and data the unit shares: its one front door           | every unit                               |
| `ui.ts`       | Svelte screens (`export { default as X } from './X.svelte'`) | if the unit has any `.svelte`            |
| `world.ts`    | What touches Babylon (`@babylonjs/lite`)                     | if the unit has any 3D                   |
| `serve.ts`    | The one function the director calls to start the unit        | if the director starts it                |
| `messages.ts` | Bus command and event types                                  | if the unit has any                      |
| `stages.ts`   | The unit's `core/machine.ts` machine                         | if the unit has stages; only `app` today |

- Missing `index.ts`: `kit/hexfield`, `kit/menu`, `visit/city`, `visit/city/places`. Add them
  (`visit/city` re-exports only what the parts share; `places` today is reached by deep file).
- `engine/shared` stays without an `index.ts` (callers import the file); say so in `AGENTS.md`.
- `architecture.test.ts` gains: every unit has `index.ts`; a role file is only named above;
  an outside import may name only `index`, `ui`, `world` (and `serve` from `app`).
- Check each unit's role files against the table and add the test's findings to the task list in
  the Review (no unit gets an empty role file just to match).

### 2. Imports

`#lib/...` everywhere, relative only inside one folder (`./x`). Today `engine` has 130 and `sims`
58 `../` imports, `app` 21. ESLint `no-restricted-imports` with pattern `../*` over `src/lib`
(not tests, not stories) keeps it that way. Mechanical: a codemod with `git grep`, then `pnpm check`.

### 3. Groups inside the flat folders

Folders over about 25 files get sub-folders by theme. A group is **part of its unit, not a unit**:
`architecture.test.ts` ignores groups for cycles and for the outside-import rule, and a group is
never imported from outside the unit. Names are the nouns the files already carry.

| Unit               | Files now | Groups (proposed)                                                                                                                                                                                                                                                                                                      |
| ------------------ | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `visit/street`     | 61        | `folk` (crowd, folk, people, critters, roam, passengers, turned), `ways` (traffic, train, chase, chasers, moves, marks, line), `signage` (ads, signs, neon, holograms, lights), `buildings` (buildings, roofs, alley, alleys, cafe, furniture, stands), `fx` (glass, spectacle, rift, breach, fall, kill, lash, whiff) |
| `visit/city/realm` | 45        | `wards` (the nine `*-town.ts`, `towns`, `ward-kit`, `streets`), `skyline` (citadel, rampart, spires, waterfront, bridge parts), `weather` (rain, storm, ocean, spray, searchlights), the rest stays                                                                                                                    |
| `visit/arcade`     | 33        | `cabinets` (course, karts, track, lessons, scoreboard), `room` (interior, floor, walkways, structure, room, place), the rest stays                                                                                                                                                                                     |

Files not listed stay where they are; a file that fits no group stays in the unit's root. The
exact membership is decided by what imports what (no group cycle), not by this table.
Role files, `index.ts`, and the unit's `Structures.exhibits.ts` stay in the root.

### 4. Vocabulary

Defaults (change one before its task starts):

- **realm**: a Babylon scene a chapter hands the engine (`engine/scene/realm.ts` `Realm`, `CityRealm`,
  `PlaceRealm`, `SafehouseRealm`). It is not a folder name: rename folder `visit/city/realm` to
  `visit/city/metropolis` (its main file) so "realm" means one thing.
- **set**: the 3D set of one place (`StreetSet`, `ArcadeSet`); file `set.ts` / `arcade-set.ts`
  becomes `<chapter>-set.ts` in both (`street-set.ts`).
- **world**: only the role file `world.ts` and `app/world/` (the host); no other file uses it.
- **Factory verbs**: `create*` makes an object, `build*` returns data (voxels, cells), `serve*`
  starts a chapter for the director. Rename the 9 `build*` and 8 `serve*` that break it.
- **Singular and plural**: `alley`/`alleys`, `figure`/`figures`, `wave`/`waves`: the plural holds
  the table, the singular the one thing; if a pair is one idea, merge it, else rename by role
  (`alley-row.ts`, `alley.ts`). Decide per pair by reading both.
- **Same name, different job** (`holograms`, `sounds`, `signs`, `layout`, `traffic`, `theme`):
  keep when one is the engine's and the others use it; rename a file that only shares the word
  (`street/menu.ts` is not `kit/menu`). List what changed in the `Review`.
- **Odd names**: `*.worker.ts` stays (the bundler needs the suffix) and is added to the naming
  note; `terrain.rise.test.ts` becomes `terrain-rise.test.ts`; story fixtures are
  `<Unit>.exhibits.ts` or `Structures.exhibits.ts` only; `src/lib/test/` is kept and named in
  `docs/features/testing.md` as the one folder outside the layers.

### 5. Docs

- `AGENTS.md` layout table: `sims/` is `system`, `topology`, `viz` (`pipeline` and `platform` are
  parts of `viz`); the import rule is "`x`, `x/ui` or `x/world` (files, not folders)"; one line each
  on the role-file table and the import style. Keep it under 150 lines.
- `docs/README.md` Terms: the vocabulary above, once.
- `docs/features/architecture-review.md`: the scan, so the next one starts from it.

```mermaid
flowchart LR
  docs["1. AGENTS + test rules"] --> imp["2. imports to #lib"]
  imp --> shape["3. index + role files"]
  shape --> names["4. renames"]
  names --> groups["5. groups in street, realm, arcade"]
```

Each step leaves `pnpm check` and the unit tests green; a rename is its own step, with a
`git mv` so history follows.

## Tasks

- [x] `AGENTS.md`, `docs/README.md` and `docs/features/architecture-review.md` corrected (Spec 5, minus
      what later tasks change); `pnpm plans` run.
- [x] `architecture.test.ts`: every unit has `index.ts`; role files are named from the table; an
      outside import names only `index`, `ui`, `world`. Add them failing, then fix by the next tasks.
- [x] ESLint rule against `../` imports in `src/lib`; codemod `engine`, `sims`, `app` to `#lib/`.
- [x] `index.ts` for `kit/hexfield`, `kit/menu`, `visit/city`, `visit/city/places`; fix outside
      importers of `places`.
- [x] Audit each unit against the role table; move any stray file (a `.svelte` not in `ui.ts`,
      Babylon code not in `world.ts`) and record the result in the Review.
- [x] Vocabulary renames: `realm` folder, `*-set.ts`, factory verbs, the three singular/plural pairs,
      the same-word files, `terrain.rise.test.ts`. One commit-sized step each, `git mv`.
- [x] Groups for `visit/street`, `visit/city/realm`, `visit/arcade`; the architecture test learns
      groups; no group is imported from outside its unit.
- [x] Planted bug in `scripts/mutations.mjs` for the new test: a unit's file imported past its
      `index`/`ui`/`world`.

## Verify

- After each task: `pnpm vitest --run src/lib/architecture.test.ts`, `pnpm test:changed`, `pnpm check`.
- `git grep -n "from '\.\./" src/lib` finds nothing outside tests and stories.
- Stories and the storybook build still find their fixtures: `pnpm build-storybook`.
- `pnpm verify` once, at the end. No capture needed: nothing visible changes.

## Review

Done 2026-12-17; `pnpm verify` result below. Nothing the visitor sees moved.

**What moved**

- **Imports:** 177 `../` imports became `#lib/...`; ESLint `no-restricted-imports` keeps it so
  (tests, stories and fixtures excepted).
- **Front doors:** `index.ts` added to `kit/hexfield`, `kit/menu`, `visit/city` (only the parts'
  message types) and `visit/city/places`. `MenuProps` is read from `kit/menu`, not `kit/menu/ui`;
  `FIGHT_FLOOR` moved from `places/world.ts` to `places/index.ts`, so the director no longer
  pulls 3D to read a number.
- **Role audit** (`architecture.test.ts`, `the shape of a unit`): `ui.ts` exactly when a unit has
  screens, `world.ts` exactly when it has 3D, `serve.ts` shown through `index.ts`, role names only
  in a unit's root, groups one folder deep. It found three misused role names, renamed:
  `sims/system/world.ts` is `cluster.ts` (`World` is `Cluster`), `visit/city/hub/world.ts` is
  `box.ts` (`HubWorld` is `HubBox`), `visit/street/stages.ts` is `plunge-stages.ts` (no machine).
  The plan's "street has a machine" was wrong; only `app` does.
- **Groups:** `street/{folk,ways,signage,buildings,fx}`, `metropolis/{wards,skyline,weather}`,
  `arcade/{cabinets,room}` (96 files, tests beside them); stems as the Spec listed, none cycles.
  Group names equal to a file (`folk/folk.ts`, `room/room.ts`, `buildings/buildings.ts`) are kept.
- **Renames:** folder `visit/city/realm` is `metropolis`; `street/set.ts` is `street-set.ts`;
  `street/menu.ts` is `stall-menus.ts`; `Signs` (`sims/system`) is `Vitals` (`signs.ts` to
  `vitals.ts`, `Live.signs` to `Live.vitals`); `WorldLabels` is `PlaceLabels`; `alley`/`alleys` are
  `chase-alley`/`side-alleys`; `figure`/`figures` are `figure-voxels`/`jointed-figures`; `wave.ts`
  is `wave-spec.ts` (`waves.ts` stays the table); `terrain.rise.test.ts` is `terrain-rise.test.ts`;
  the six `generate*` became `build*` (they return data). Every `build*` returns data and every
  `serve*` starts a unit, so none of those changed.
- **Planted bug:** `a unit's starter is not shown by its index` in `scripts/mutations.mjs`
  (CI runs it, never locally).
- **Docs:** `AGENTS.md` (sims row, doors, import style, words; 144 lines), `docs/README.md` Terms,
  `docs/features/testing.md` (`src/lib/test/`), `architecture-review.md` (the scan), and the paths in
  `docs/features/*`, `docs/machines/*` and plans 04 to 08. A tool followed each `git mv`.

**Kept and why:** `holograms`, `traffic`, `layout`, `sounds`, `theme` and the two `signs` files
sit in several units because each is the unit's own use of one idea; no unit imports another's.
`engine/shared` has no `index.ts` (callers import the file). `*.worker.ts` keeps its suffix.

**For the owner:** `metropolis` is now both the folder and your README term for the nice city
(its main file was already `metropolis.ts`). Say if you want another folder name.
