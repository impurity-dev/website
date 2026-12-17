# Browser tests (Playwright)

[Documents](../README.md) · Plan: playwright · [testing](testing.md) · Jumps: [admin](admin.md)

```mermaid
flowchart LR
  spec["spec"] --> fx["fixtures.ts: Visit"]
  fx -->|"stage.jump {Target}"| dir["director → machines"]
  fx -->|"expect.poll(path)"| dir
  full["playthrough.spec.ts"] -->|"types the offered line"| term["the real prompt"] --> dir
```

- **The hook:** `pnpm build --mode test` reads `.env.test` (`ADMIN=true`, `E2E=true`).
  `core/e2e.ts` (`E2E`, from `__E2E__`) lets `+page.svelte` set `window.__experience` and
  `window.__destinations` (the admin map's nodes). Absent from every other build.
- Runs against `pnpm preview` on 4173 (never `pnpm dev`: stale styles). `playwright.config.ts`
  builds it itself; two projects, `fast` and `full`.
- **Gotcha:** the config reuses whatever already listens on 4173. A plain `pnpm preview` there (a
  non-test build, no `window.__experience`) fails every jump spec with `reading 'app'`: stop it first.
- **Assert on the machines** (`experience.app.path()`, e.g. `app:world → stages:opening →
story:arcade`) and on terminal text, never on pixels: there is no WebGPU in CI, and the world
  giving up still emits `world.ready`, so the machines advance.

| File                           | Holds                                                                          |
| ------------------------------ | ------------------------------------------------------------------------------ |
| `e2e/fixtures.ts`              | `Visit`: `enter`, `jump(Target)`, `where`, `expectPath`, `type`                |
| `e2e/jump/*.spec.ts`           | Chooser, `/resume` without JS, address, never-lock rules, every admin-map node |
| `e2e/full/play.ts`             | Moves: `playOpening`, `collectRewards`, `playBlackout`                         |
| `e2e/full/playthrough.spec.ts` | One test, chooser to the Blackout's review                                     |

## The playthrough

- **Opening:** reads what the prompt offers (the break-in's placeholder, then the terminal's first
  `.offer`) and types it until the stage is `explore`. Nothing is jumped to. Fails after 90 s on one
  path with nothing offered.
- **City:** free play, so it types `ghost`, then `cd /home/tyler/<section>` and `take` for each of
  the five sections.
- **Blackout:** `blackout`, then `button.go`, the crew's hinted choice, or "ask for help"
  (the Line, held once every reward is taken) until `.blackout.saved`. About 10 minutes.

## Guards the specs carry

- **Page errors fail a spec:** `fixtures.ts` collects `pageerror` and `console.error` (except what a
  machine with no WebGPU says: `EXPECTED`) and asserts none after the test.
- `a11y.spec.ts`: axe on `/` and `/resume`, no serious or critical violation.
- `resume.spec.ts` and `content/leaks.test.ts` share `content/leaks.ts`: no email, phone or address.
- `visual.spec.ts`: screenshots of `/resume`, the chooser (its canvas hidden) and the terminal's log at
  1600x900 and 390x780, 2% of pixels allowed to differ. Baselines are in `e2e/jump/visual.spec.ts-snapshots`
  and change only with `pnpm exec playwright test visual --update-snapshots=all`, in a change the owner
  reads. They are made on Linux and the font is the machine's: a CI diff from a different font is
  a baseline to remake, not a bug.
- `motion.spec.ts`: with `reducedMotion: 'reduce'` the chooser has no endless animation, leaving it is at
  once (under 2 s), and the opening skip, a door and the prompt still work.
- The `mobile` project runs the jump specs at 390x780 with touch (not `destinations`).
- The `smoke` project (`e2e/smoke`) runs against a deployed site: `E2E_BASE_URL=https://… pnpm e2e:smoke`.
  `deploy.yml` runs it after each deploy, so a wrong `BASE_PATH` is caught.

## Commands and CI

| Command         | Runs                       | Where                               |
| --------------- | -------------------------- | ----------------------------------- |
| `pnpm e2e`      | `fast`: jump specs, ~1 min | `build.yml` job `e2e`, every push   |
| `pnpm e2e:full` | `full`: the playthrough    | `e2e-full.yml`, nightly and by hand |
| `pnpm e2e:ui`   | Playwright's UI            | Locally                             |

- First time: `pnpm exec playwright install chromium`. Launch args include `--mute-audio`.
- A failed nightly opens an issue (`e2e-full.yml`).
- Traces are kept on failure (`test-results/`, ignored); delete them once read.

## Gotchas

- A jump target must be a `Target` (`app/jump.ts`): `{ at: 'beat', beat }` only takes a beat id, not `over`;
  after the opening use `{ at: 'section' }` or `{ at: 'city' }`.
- The hook is set in an `$effect`: prerender has no `window`.
- Run the fast suite alone: it and the playthrough share port 4173.

**Not built:** canvas screenshots, the camera's shake under reduced motion (the viewport has no GPU in CI), other browsers,
puzzles' own steps (the city's chapters are not walked; sections are reached with `cd`).
