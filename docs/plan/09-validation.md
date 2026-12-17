---
status: reviewing
priority: 9
summary: Property tests (fast-check) for the pure rules, plus dead-code, content, size, visual, motion, link and dependency checks.
feature: features/testing.md
---

# Validation and property tests

## Goal

Owner, 2026-12-17: asked whether we have property testing. We do not: no library, and the nearest
thing is hand-rolled seeded sweeps (`random faults`, `chaos`, `every scenario` in `sims/system`, the
ward sweeps). Those find a failing seed but do not shrink it to a small case, take their inputs
from a seed range rather than from generated values, and each picks its own way to replay.
This plan adds [fast-check](https://fast-check.dev) for the few rules that are pure and stated as
"for any input". The long simulations stay as they are. A scan of what else guards the site (same
day) found seven gaps; parts 4 to 10 of the Spec close them. Behaviour does not change.

Not here: converting the sims' seeded sweeps (they test whole systems, not pure rules), any property
over Babylon or the DOM, coverage percentages (the planted bugs answer "do the tests catch it"
better), Lighthouse (noise for a WebGPU page), and more fuzzing than part 2.

## Spec

```mermaid
flowchart LR
  lib["fast-check<br/>(dev dependency)"] --> helper["src/lib/test/property.ts<br/>one config: runs, seed, replay"]
  helper --> shell["shell input never throws,<br/>cd is denied until the opening ends"]
  helper --> machine["any event order leaves a valid state"]
  helper --> map["blocked and route agree for any point"]
  helper --> pure["round-trips: paths, rng, props"]
```

### 1. The helper

`src/lib/test/property.ts` (the one folder outside the layers, `docs/features/testing.md`) exports
`property(name, arbitraries, predicate)` and `fc`. It owns the settings, so no test sets its own:

- `numRuns: 100` for a unit test (it must finish in about 2 s); `integration()`-registered
  properties use `numRuns: 2000`.
- A fixed `seed` per run from `PROPERTY_SEED` (CI sets a new one each run and prints it; local runs
  use a constant so a green test stays green). A failure prints seed and path; replay with
  `PROPERTY_SEED=… pnpm vitest --run <file>`.
- Every property asserts (the repo's `requireAssertions` stays on); a predicate returns nothing and
  uses `expect`.

### 2. First properties

| Area                                                 | Property                                                                                                                                               |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `kit/shell` commands (`commands.ts`, `shell-fs.ts`)  | any line of text runs to a result without throwing; the output has no `undefined` or `[object`                                                         |
| `kit/shell` `cd`                                     | before the opening is over, `cd` to any path under `/home/tyler` is `Permission denied`; after, never                                                  |
| `core/machine.ts`                                    | any sequence of events and moves ends in a state the machine declares; a rejected move changes nothing; an event raised inside a handler runs after it |
| `core/machine.ts` `parsePath` / `pathOf`             | `pathOf(parsePath(p).flatMap(...))` round-trips for any valid path; an odd count throws                                                                |
| `core/rng.ts`                                        | the same seed gives the same sequence; every value is in `[0, 1)`                                                                                      |
| `core/props.ts` `withDefaults`                       | a given field wins over its default; no field is lost                                                                                                  |
| `visit/city/metropolis/nav.ts` `blocked`, route find | a route's every step is not `blocked`; a point inside a solid is `blocked` for any radius ≥ 0                                                          |
| "never lock content"                                 | `skip`, `ghost`, `blackout` and `/resume` are reachable from any state of the app machine                                                              |

Rows are the first pass: each is confirmed by reading the code, and a row with no true "for any
input" rule is dropped and said so in the Review, not replaced silently. Where a property finds a
real bug, fix the bug (or ask the owner if it changes behaviour) and keep a plain example test of the
shrunk case beside it.

### 3. Rules

- A property is a unit test: short, deterministic by seed, no timeouts of its own. A slow one is
  `integration()`.
- Generators for game types live beside the type's tests, not in `test/`; `test/property.ts` holds
  only the config and shared primitives (`fc` re-export, path and command-line arbitraries).
- `docs/features/testing.md` gets a "Properties" section (when to write one, the seed variable, how to
  replay); `AGENTS.md` is unchanged unless the section pushes it past its limit.

### 4. Dead code and unused dependencies

`knip` (dev dependency, `knip.json`) reports unused files, exports and dependencies. Run it as part
of `pnpm lint`. Entry points: the SvelteKit routes, `*.worker.ts`, `*.stories.svelte`,
`*.exhibits.ts`, `scripts/`, Playwright specs. Anything it reports is deleted, or listed in
`knip.json` with a one-line reason; the first run is expected to find leftovers of plan 09's
(package consistency) renames.

### 5. Content against the source

`content/` is the one source of résumé facts. A test checks, without inventing anything:

- every JSON file parses against a schema (`zod` if already a dependency, else a plain type guard):
  required fields present, dates `YYYY` or `YYYY-MM`, ranges ordered, no empty strings;
- no phone number, street address or email in `content/`, `src/routes` or the built `/resume` (the
  build guard already checks the build; this adds the source);
- the employers, titles and date ranges in `content/` each appear in `resume.pdf`'s extracted text
  (a `scripts/` extraction run once and its text kept as a fixture beside the test, so the test needs
  no PDF tool). A mismatch fails and names the field. The owner decides which side is right.

### 6. Size budget for the game

`scripts/check-build.mjs` already caps what `/resume` loads. Add a second cap on the whole build:
total gzipped JS of the game chunks, and the largest single chunk, each with a limit set about 10%
over today's size and written in the script with the date it was set. Raising a limit is a visible
edit in a commit, not silent growth.

### 7. Visual regression for the stable screens

Playwright `toHaveScreenshot` on `/resume`, the chooser and the terminal log at 1600x900 and
390x780 (`--mute-audio`, animations off, fonts loaded). Not the WebGPU viewport: it is masked out.
Baselines are kept in `e2e/` and are updated only by `pnpm e2e --update-snapshots`, in a change the
owner reads. Runs in the `fast` and `mobile` projects.

### 8. Reduced motion end to end

A jump spec with `reducedMotion: 'reduce'` plays the opening skip, a door and the arrival, and
asserts what `Settings` promises: no camera shake, no timed wait the visitor cannot skip, and the
terminal still reachable. What reduced motion changes is read from `docs/features/` first.

### 9. Links

A script run in CI after `pnpm build` extracts every external `href` from `/resume` and the
terminal's link table (`kit/shell/links.ts`) and requests it. A failure is a warning in the job, not
a red build (other people's sites go down); a changed URL in `content/` is checked in the test above.

### 10. Dependencies

`pnpm audit --prod` in the `build.yml` workflow (fails on high or critical), and a weekly Dependabot
config for npm and GitHub Actions, grouped so it is one pull request a week.

## Tasks

- [x] `pnpm add -D fast-check`; `src/lib/test/property.ts` with `property()`, the seed variable and
      its test (same seed, same run; a failing property prints the seed).
- [x] Shell properties: never throws, no `undefined` in output, `cd` denied before the opening and
      allowed after.
- [x] Machine properties: any event order ends in a declared state; rejected move changes nothing;
      run-to-completion order; `parsePath`/`pathOf` round-trip.
- [x] `rng`, `withDefaults` properties.
- [x] Walking map: route steps are not `blocked`; solid points are `blocked`. Any cost over about 2 s
      becomes `integration()`.
- [x] "Never lock content": from any app state the four escapes are reachable (reads
      `docs/machines/app.md`; uses the app machine without Babylon).
- [x] Each failure found: fix or ask, with a plain regression test of the shrunk case.
- [x] CI sets `PROPERTY_SEED` per run (`.github/workflows/build.yml`) and prints it.
- [x] Planted bugs in `scripts/mutations.mjs` (CI only): `cd` allowed before the opening ends;
      a rejected move still changes the state.
- [x] `knip` with `knip.json`, in `pnpm lint`; every finding deleted or justified.
- [x] Content test: schema, no contact details in source, fields found in `resume.pdf`'s text
      fixture; the extraction script.
- [x] Game size caps in `scripts/check-build.mjs`, set from today's build.
- [x] Screenshot specs for `/resume`, chooser and terminal log at both sizes; baselines committed.
- [x] Reduced-motion jump spec.
- [x] Link check script and CI step (warns, does not fail).
- [x] `pnpm audit --prod` in CI; `.github/dependabot.yml`.
- [x] `docs/features/testing.md`: "Properties" and a table of every check (what it guards, the
      command, where it runs); `docs/features/e2e.md` for the screenshot and motion specs;
      `pnpm plans`.

## Verify

- `pnpm vitest --run src/lib/test src/lib/core src/lib/kit/shell`, `pnpm check`, `pnpm lint`.
- Run each property file twice with different `PROPERTY_SEED` values; both green, and a deliberate
  break (local only, reverted) turns the property red with a shrunk example and a replayable seed.
- `pnpm test` stays under its current time by more than a few seconds; `pnpm verify` once.
- `pnpm lint` runs `knip` and passes; `pnpm build && pnpm check:build` passes with the new caps and
  fails when a cap is lowered below today's size (local, reverted).
- Content test: change one date in `content/` (local, reverted) and see it fail naming the field.
- `pnpm e2e` passes with baselines; a changed colour in the theme (local, reverted) fails a
  screenshot.

## Review

**What changed, in plain words.** The pure rules are now also checked against generated input
(`fast-check`, `src/lib/test/property.ts`), and seven more guards watch the site. Nothing the visitor
sees changed. How each works: `docs/features/testing.md` ("Properties", "Every check"),
`docs/features/e2e.md`.

**Properties** (`*.property.test.ts`; all rows of part 2 became properties except as noted):

- Shell: any line runs without throwing and prints no `undefined` or `[object`; `cd` into any
  directory of the owner's home is `Permission denied` until the opening is over, and never after.
- `Machine`: any moves on any graph end in a declared state; a refused move changes nothing (no hook,
  no listener); enter and exit alternate; a move or event raised inside a hook waits for it.
  `parsePath`/`pathOf` round-trip, an odd count throws. `rng`, `hashString`, `withDefaults`.
- Walking map: a solid is `blocked` for any radius; blocked at a radius is blocked at a larger one;
  every ride and walk of a route is clear (this one is `integration`, 47 s for 2000 cases).
- **Dropped or narrowed, as the plan asked me to say:** "never lock content" is the stages only
  (`skip tutorial`, the way out of a fight and of a cinematic reach free play from any order of
  asking). `ghost` and `/resume` are shell and route rules with no app-machine state to quantify
  over; the shell property (the prompt runs a second line after any first) is what covers them.
- No bug found by a property. A plain bare `skip` is one step of the tutorial by design, not the
  way out (`skip tutorial` is): my first property assumed otherwise and I fixed the property.
- Replay: `PROPERTY_SEED=<seed from the failure> pnpm vitest --run <file>`. Both planted bugs
  (`cd` allowed early; a refused move still changes state) turn their properties red with a shrunk
  case (tried locally, reverted; added to `scripts/mutations.mjs`, CI only).

**knip** found 3 unused files, 4 unused dev dependencies and ~250 dead exports. Deleted: 34 dead
exports and the `Clock` class, `src/lib/index.ts`, `vitest-browser-svelte`, and what they left behind.
Kept, with a reason in `knip.jsonc`: every `index.ts` export (a unit's public face: about 215 are
unused by anyone yet, which you may want to trim), `scripts/audition-page.js`, the Tailwind plugins
(read from CSS), `react` (Storybook), `pdftotext`.

**Content test** (`content/source.test.ts`) found two real differences with `resume.pdf`, listed in
the test as `UNDECIDED` for you to settle: the content has Staff Engineer (Solutions) `2023 - 2024`
and Principal Engineer `2021 - 2023`; the PDF has Solutions/Staff Engineer November 2022 to September
2024 and Principal Software Engineer October 2021 to November 2022. Fix the content or the PDF, then
empty that list. Titles are compared word by word (the content shortens them).

**Size caps** (`check-build.mjs`, set 2026-12-17): whole build 700 KB gzipped (was 635), largest file
197 KB (was 179).

**Not as asked:** the motion spec cannot see the camera shake (no GPU in CI): it checks the chooser
is still, leaving it is at once, and the skip, a door and the prompt work. The chooser picture hides
its canvas, so the cards are empty frames. `security.yml` already ran `pnpm audit --prod` weekly; it
now also runs in `build.yml`, and Dependabot is grouped. Baselines were made on this Linux machine:
if CI's fonts differ, remake them with `--update-snapshots`.

**Look at:** `src/lib/test/property.ts`, `knip.jsonc`, `e2e/jump/visual.spec.ts-snapshots/`, the
`UNDECIDED` list. **Found, not mine:** 68 of the 802 planted bugs in `scripts/mutations.mjs` are stale
(their `find` text no longer occurs); `test:mutations` reports them as STALE in CI.
