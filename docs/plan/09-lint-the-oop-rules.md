---
status: reviewing
priority: 09
summary: The OOP rules that are only "review" today become lint rules, with a ratchet so the old code is a shrinking baseline and new code fails.
feature: features/testing.md
---

# Lint the OOP rules, with a ratchet

## Goal

Owner, 2026-12-29: "I'm having issues with consistency in our code." Found the same day: `docs/CODEQUALITY.md` and `AGENTS.md` state rules that nothing checks (`workflow/SKILL.md` lists their guard as "review"), so old code that breaks them is copied by new work. A rule that only lives in prose is a suggestion. Each of these becomes a lint error; the code that already breaks it is a baseline that can only shrink.

## Spec

| Rule (where written)                                                                                            | Today                                                                                             | Becomes                                                                                                                                                    |
| --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A constructor takes nothing, or one `private readonly props: XProps` (`AGENTS.md`)                              | `eslint.config.js` `WRITTEN` only counts parameters (`params.length>1`); one non-props one passes | The one parameter is named `props` and typed `<Class>Props` (parameter property or plain).                                                                 |
| A thing with ways to act on it is a class, never a function returning an object of functions (`CODEQUALITY.md`) | none (about 27 `create*`/`make*` exports)                                                         | Error: an exported function or arrow whose `return` is an object literal with a function-valued property.                                                  |
| No `() => T` closure prop: a service is a member of an object passed in (`AGENTS.md`)                           | none (hundreds)                                                                                   | Error: a property of a type named `*Props` whose type is a function returning anything but `void`. `void` callbacks (`onLap`) stay, counted in the report. |
| Anything with stages is a machine named `XMachine` / `XState` (`machine-naming.test.ts`)                        | a test                                                                                            | stays a test; named here so the table is the whole list.                                                                                                   |

- **Where:** a local ESLint plugin in `scripts/eslint-oop.mjs` (rules with `RuleTester` tests in `scripts/eslint-oop.test.ts`, run by `pnpm test`) loaded by `eslint.config.js`; messages say what to do instead and name the exemplar (`Hologram` / `HologramBatch`, `docs/plan/12-instancing.md`).
- **The ratchet:** ESLint bulk suppressions (`eslint --suppress-rule <id>`, `eslint-suppressions.json`): existing violations are suppressed per file and count; a fixed one makes ESLint fail until the suppression is pruned (`--prune-suppressions`), so the number only goes down. **Decided (owner, 2026-12-29): the baseline is allowed.** `AGENTS.md` said \"one config, no per-file exceptions\"; the suppression file is a per-file list by another name, so `AGENTS.md` now says it is a baseline, never added to by hand, and a `git diff` guard in `pre-commit` fails if it gains a line. Converting the violations (`docs/plan/48-review-closure-props.md` is the start of that) is what shrinks it.
- **Never:** a rule that silences itself by name (`props` alias tricks), a disable comment without a reason (the config already forbids it), a new entry in the baseline.
- **Not built:** a rule for "change things over the buses" (no syntactic shape to match); that one stays review and is named as such in the skill.

## Tasks

- [x] Read ESLint's bulk-suppression docs for this version (`eslint` 10) and write down the exact flags and file name at the top of `docs/features/testing.md`.
- [x] `scripts/eslint-oop.mjs`: the three rules above, each with a `RuleTester` test of valid and invalid code (`scripts/eslint-oop.test.ts`).
- [x] Wire it into `eslint.config.js` for `SOURCE` (not `TOOLING`); run `pnpm lint` and read the count per rule before suppressing anything; put the counts in the plan's Review.
- [x] `eslint --suppress-all` for the three rules and commit `eslint-suppressions.json`; `pnpm lint` passes.
- [x] Guard: `pre-commit` and a unit test fail if `eslint-suppressions.json` gained a count against `HEAD` (it may only shrink).
- [x] Remove the now-redundant `constructor` entry from `WRITTEN`; update `workflow/SKILL.md` (those rows say "ESLint oop rules", not "review"), `CODEQUALITY.md` and `AGENTS.md` ("Rules everywhere" names the baseline).

## Verify

- `pnpm vitest --run scripts`, `pnpm lint` (passes with the baseline; a hand-written violating file in a scratch copy fails), `pnpm verify`.
- A file fixed by hand makes `pnpm lint` fail until pruned; check once and say so.

## Review

Counts at wiring (all of `src`, tests and tooling excluded): `oop/constructor-props` 156, `oop/no-closure-props` 25, `oop/no-object-of-functions` 9 (the plan estimated far more closure props; the rule counts only types named `*Props`). All suppressed in `eslint-suppressions.json`. Checked once: emptying one constructor's violation made `eslint` fail with "suppressions left that do not occur anymore" until pruned; restored.

After (2026-12-29, the first conversions): `oop/no-object-of-functions` is **0**: a keyed table typed `Record<…>` is data and an object needs two or more functions to count (one hook, like a layout's `dirView`, is data); `Way`, `Layout` and `SudoCommand` became classes (`engine/cameras/way.ts`, `kit/waypoints/waypoint-table.ts`, `kit/shell/commands/shell-misc.ts`). The six module constants built from them carry a reasoned `no-restricted-syntax` disable (pure data, not a service). Left in the baseline: `oop/constructor-props` 156, `oop/no-closure-props` 25. The `player/feet` ↔ `player/head` loop is gone (`head/lens.ts` holds the lens maths), `CYCLES` is empty.

Second pass (2026-12-29): `oop/constructor-props` is **0**: every constructor takes nothing or one `props: <Class>Props` (150 by a one-off codemod, the rest by hand; `Way`, `Layout`, `SudoCommand` earlier). Then `random: () => number` props became `dice: Draws` (`core/data/rng.ts`: `Dice` seeded, `UNSEEDED`; nine props). Live readers `shown`, `clocked` and `snapshot` became objects with a getter (`street`, `story`). Left in the baseline: `oop/no-closure-props` **13**: factories and seams (`make`, `run`, `createContext`, `nextFrame`, `loadFace`), readers (`due`, `zones`, `chaserStances`, `face`), scope `own` (two) and the terminal's `complete`/`hint`. Converting them means deciding what each service object is (a `Random` class first); that is the next step of this plan and of plan 48 (`docs/plan/48-review-closure-props.md`). The plan stays `reviewing` and is not done while the 25 remain.

Third pass (2026-12-29, owner: "no exception, these could be fired via eventing"): the rule keeps no exemption. Converted: `own` x2 (the builders return `owned`, the street and the city own them), `face` (data `faces`), `zones` (data), `due` (the chase sends `left` on each `tick` event), `chaserStances` (`people`), the terminal's `complete`/`hint` (`PromptHelp` classes, `kit/shell/hints.ts`). **5 left in the baseline**: `Memo.make`, `LoadableMachine.run`, audio `createContext`, neon `loadFace`, arrival `nextFrame`. Over a command bus they hit three limits: `SCENERY`, `STREET_CUBES` and `CITADEL_STONE` are module-level `LoadableMachine`s made at import, with no visit scope to hold a bus; `AudioEngine` lives in the app scope, which outlives the visit's bus; the neon signs are made inside builders with no bus in reach. `BrowserService` (`core/runtime/browser-service.ts`) is the existing injected service for what the page does; asked of the owner whether the browser seams go there instead.

Fourth pass (2026-12-29, owner chose the browser seams on `BrowserService` and the core primitives as classes): **the baseline is empty.** `createContext` → `window.audioContext()`, `nextFrame` → `window.nextFrame()` (`core/runtime/browser-service.ts`; the engine and `Arrival` take `window`), neon `loadFace` → `face?: LoadableMachine<void>`, `Memo` is abstract (`protected make`), `LoadableMachine` takes a `LoadWork` (`id`, `run()`; one small class per piece of work, `_test/load-work.ts` `FnWork` for tests). `eslint-suppressions.json` is `{}`; `pnpm suppressions:check` keeps it so. Not built: the bus for these (module-level loads, the app-scope engine and the builders have none in reach).

Fifth pass (2026-12-30, owner: "the bus is the communication between disparate objects; DI gets messy"): the `BrowserService` seams and the module-level loads are reopened. **Not done.** Read first: production already hands the loads to the world through a state's `needs` and params; only the `create` shortcuts, two stories and `CityRealm.create` reach for the module singletons. Done: `STREET_CUBES` / `streetCubes()` / `StreetSet.create` are gone; `StreetCubesWork` is a class and `createAppLoads` makes the machine (`app/game/loading.ts`); tests and stories build `new StreetSet({ cubes })`. `SCENERY` and `CITADEL_STONE` likewise (`CityRealm.create` gone; stories use `storyRealm` in `_storybook/story-scope.ts`, which reads the app scope's loads); no module-level load is left. Left: decide with the owner whether `BrowserService.audioContext()` / `nextFrame()` and neon's `face` become app-bus commands, since the app scope has no bus yet (only the visit's `MESSAGES`).

Sixth pass (2026-12-30): the app bus exists (`docs/features/messaging.md`; its plan is finished and deleted). neon's `face` is no longer passed into the signs: it asks `load.face` of the app bus, answered by `AssetLoader` (`BrowserService.audioContext()` / `nextFrame()` stay handed in: raw browser objects are DI, owner 2026-12-30); the module-level loads and neon's `FACES` map are gone. Nothing in this plan is open except `pnpm verify` and the owner's review.
