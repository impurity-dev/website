---
status: todo
priority: 15
summary: Audit the whole chase for camera work, visor and cursor motion: a headless sweep of every leg and fight, a trace to switch on in the browser, and every finding fixed.
feature: features/opening.md
---

# Audit the chase: camera, visor, cursor

## Goal

Owner, 2026-12-23: "audit the entire chase scene and make sure the camera work, visor, and cursor motions are good."
Plan 04 left the chase with one lock-on, an eased camera and a travelling cursor, but its faults were only found
by the owner playing it (the second mouth spinning the view, locks off target, the cursor drifting). This plan
finds them first: every leg (`chase1` to `chase7`), every fight kind, every moment, measured against limits, and
fixed. It also carries plan 04's captures, which were not possible at the time.

## What is checked

```mermaid
flowchart LR
  sweep["headless sweep<br/>(chase-audit.test.ts)"] --> frames["each frame:<br/>head, lens, roll, cursor, locks"]
  trace["browser trace<br/>(admin: camera trace)"] --> frames
  frames --> limits["CHASE_LIMITS"]
  limits -->|"over"| finding["a finding: leg, state path, frame"]
  finding --> fix["fixed, with a test"]
```

| What               | Measured each frame                                                     | Limit (`CHASE_LIMITS`)                                                                                  |
| ------------------ | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Head turn          | yaw and pitch speed of the camera pose (`bearing`), and their change    | speed ≤ `MAX_SWING` 4 rad/s (5 with the feet's own turn); no frame's change of speed over the accel cap |
| Head on its target | angle between the view's centre and a lone lock, once `Follow` is round | under 3° after 1.2 s                                                                                    |
| Roll               | `camera.roll`                                                           | ≤ `LEAN.most`, changes eased                                                                            |
| Lens               | fov and its speed of change (`stretch`, zoom, `AIM_ROOM`, recoil dip)   | one total cap; never a step over 2% a frame                                                             |
| Cursor             | `Visor.cursor` speed, and where it ends against its goal                | no jump over 8% of the screen in a frame; within 1% of a lock                                           |
| Locks              | each `Visor.locks`/`tracking` entry against its target's projection     | on it within 1%; never drawn for a body not shown                                                       |
| Lock life          | appear/disappear count per pid; remounts                                | one appearance per target; scan → attack never remounts                                                 |
| Visor mode         | `data-mode` changes                                                     | no flicker (a mode held at least 0.3 s)                                                                 |
| Pace               | `FrameSystems.pace.now`                                                 | eased (`PACE_EASE`); never 0 outside the menu                                                           |

## Spec

- **`CHASE_LIMITS`** (one table, `app/host/audit/chase-limits.ts` or beside `frame-systems.ts`; the layout
  test's 12-file limit decides the folder) holds the limits above; the numbers start as given and the owner
  can tune them.
- **The headless sweep** (`chase-audit.test.ts`, tagged `integration()`): the real rules stepped at 60 fps with
  no Babylon. The `Story` (every leg, each way, each fight kind: pounce, strike, swarm, block, climb, the
  perched drop, the wreck, the mouths), the pack (`Pack`, `Processes`), `FightFx` with bodies from the pack's
  stances, the `Player`'s head path (`CharacterController`, `Parallax`, `HeadLook`) and `Hud.regard` with the
  real `View`. The first task finds whether `StreetSet` runs under `#lib/_test/lite-mock`; if not, the
  harness composes these pure parts itself and says what it leaves out. Each leg is played twice: typing
  what is offered at once, and typing late (fights landing, hits), plus once under reduced motion.
- **A finding** names the leg, the state path (`app:world:stages:opening …`), the frame and the value over the
  limit. The sweep prints every finding and fails on any.
- **The browser trace:** the sweep cannot see what the real scene does (the street's bodies, the GPU's frame
  times). An admin-only switch (☰ menu → admin, "Camera trace") records the same values each frame in the
  real game, keeps the last 20 s, and on a value over its limit logs a finding to the console and marks the
  moment on the State map (`app/admin/`). Never in a build without `ADMIN`.
- Fixes follow the rules already set (`docs/features/opening.md` "Every look in the chase eases",
  `docs/features/visor.md`): looks through `Follow`, the lock from `FrameSystems.onTarget`, the visor's
  scan by `alert.tracked`. A fix that needs a new rule gets its test beside the rule.
- Never changes: content is never locked; the prompt is always reachable; reduced motion stays still
  (no swings, no slow motion, no lens room).

Not built: the runs, mouth pursuit, train, shutter and fall of plans 05–09 (each audits its own with this
sweep once built: they add their legs to it).

## Tasks

- [ ] **The harness.** Find whether `StreetSet` runs headless under `lite-mock`; build the stepper (`chase-audit.test.ts`, `integration()`), with the per-frame record and `CHASE_LIMITS`. A test of the harness itself: a planted snap (a pose jumped by 1 rad) is found.
- [ ] **Sweep every leg.** `chase1` to `chase7`, each way, each fight kind, the mouths, the wreck, typed at once, typed late, and under reduced motion. List every finding in this plan (below, under Findings) before fixing any.
- [ ] **Fix the camera findings.** Head speed, settle, roll, lens; tests beside `parallax.test.ts`, `character-controller.test.ts`, `rush.test.ts`.
- [ ] **Fix the visor and cursor findings.** Lock placement and life, cursor travel, mode flicker; tests beside `hud.test.ts`, `frame-systems.test.ts`, `Visor.svelte.test.ts`.
- [ ] **The browser trace.** Admin switch, the recorder on the frame systems' `overlay`, findings in the console and on the State map; a test that it records nothing without `ADMIN`.
- [ ] **Captures** (carried from plan 04). The visor's DOM can be captured from Storybook even where the 3D is black: the stories "Charging at the centre", "Beam at one target", "Pulse at many", the scan lock and its turn into the attack, at 1600x900 and 390x780 (`chrome-headless-shell --mute-audio`). The 3D (a husk mid-dissolve) is the owner's to see, by the trace.
- [ ] **Docs.** `features/opening.md` and `features/visor.md`: the limits and the trace; `features/testing.md`: the sweep.

## Findings

Empty until the sweep runs.

## Verify

- `pnpm vitest --run src/lib/app/host src/lib/player`, `pnpm test:integration` (the sweep), `pnpm verify`.
- Captures as in the task above.
- By eye, the owner's: with the trace on, play the chase from ☰ menu → State map → group **Chase** → **chase1** through the last leg; the console has no findings.

## Review

Empty until the plan is `reviewing`.
