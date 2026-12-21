---
status: todo
priority: 04
summary: One kill word, and the attack as a cinematic machine: charge at the centre of the screen, shoot, dissolve into the beam colour, recoil, recharge.
feature: features/opening.md
---

# One kill word and the shot

## Goal

Owner, 2026-12-21: what you attack dissolves into the colour of your arm's laser (a new dissolve shader), in a cinematic attack: charge up, shoot, dissolve, recoil and recharge, with the charge shown in the centre of the screen. **Killing is always one command, not three** (for now). Part of the split of the former plan 03 (owner, 2026-12-21: "draft the first pass on 03, feel free to segment the plan further"). Nothing was dropped; the sibling plans are listed in `docs/PLAN.md`.

## The attack (`SHOT-*`, one machine, `ShotMachine`)

```mermaid
stateDiagram-v2
  [*] --> idle
  idle --> charging : kill typed, a target in reach
  charging --> firing : charge full
  firing --> dissolving : the beam lands
  dissolving --> recoiling : the target is gone
  recoiling --> recharging : the arm settles
  recharging --> idle : charged
  charging --> idle : target gone (cd, evaded)
```

| ID                | What happens                                                                                                                                                              |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SHOT-charging`   | `kill` typed: the arm raises and a **charge gathers at the centre of the screen** (a ring and core that grow, in the beam colour), about 0.5 s. The world slows a little. |
| `SHOT-firing`     | The beam leaves the emitter on the wrist and crosses to the target; a flare at the muzzle.                                                                                |
| `SHOT-dissolving` | The target **dissolves into the beam's colour**: the new `dissolve` shader eats its cubes away along a noise front, shedding sparks of the same colour.                   |
| `SHOT-recoiling`  | The arm kicks back and the lens dips; the camera does not shake past its limit.                                                                                           |
| `SHOT-recharging` | The charge refills in the centre, and the arm comes back to ready. A new `kill` waits until `idle`, so it cannot be spammed.                                              |

## Spec

- **One kill word: `kill`.** It aims at the nearest threat in reach (a crosshair shows which), and the
  sudo grant in the glove powers it without being typed. `sudo kill <pid>`, `strike`, `sudo pkill husk`
  and the three words the block took are removed everywhere (shell, offers, tips, tests, story lines).
  A swarm is cleared by one `kill`, which takes everything in reach. A bare `kill` never says
  "Operation not permitted" again; `kill` with no sudo in the glove is refused once, as today, until the
  grant is held.

- **The dissolve** is a new shader, `engine/shaders/wgsl/dissolve.*.wgsl`: a per-cube progress, a noise
  threshold, an edge band in the beam's colour (`BEAM_COLOUR`, one constant shared with the arm's shot),
  cubes shed as sparks. Targets are husks (`FOLK` cubes) and hurled things. Reduced motion: a fade in the
  same colour, no sparks.
- **The attack is a machine** (`ShotMachine`, `ShotState` classes, `docs/CODEQUALITY.md`): states
  `idle`, `charging`, `firing`, `dissolving`, `recoiling`, `recharging`; times are constants in one
  `SHOT` table, shorter by leg as `quicknessOf` does today. It is driven over the buses (`opening.acted`
  and a new `shot` event for the visor), and only the story starts it.
- **The charge is in the centre of the screen** (`Visor.svelte`): a ring and core on the crosshair, not
  on the deck. It shows `charging`, and the refill in `recharging`.

- The old fight kinds (pounce, strike, swarm, block, slide) become what comes at you in `RUN-FOE`; their
  placement tables stay (`FIGHTS`, `BLOCKING`), but each is answered by `kill` alone. The block no longer
  stops the world.

- Never changes: content is never locked (`skip`, `ghost`, `blackout`, `/resume`, the prompt); no

Not built: hurls and runs (plan 05), the mouth (plan 06).

## Tasks

- [ ] **One kill word.** Remove `sudo kill <pid>`, `strike`, `sudo pkill husk` and the block's three; add `kill`, grant-powered, nearest threat, a swarm in reach. Files: `story/chase/chase-fight.ts`, `story.ts`, `kit/shell`, `story/offers.ts`, `script/tips.ts`, `chase-lines.ts`. Tests: each fight kind ends on `kill`; the old words answer "no such command" (or the shell's own); `offersOf` shows only `kill`.
- [ ] **`ShotMachine`.** `visit/story/chase/shot.ts` (machine + states), `SHOT` table, bus events; test every transition and that `kill` while not `idle` is ignored once, not queued.
- [ ] **Charge at the centre.** `Visor.svelte` ring and core from the `shot` event; story in `_stories/`; capture at 1600x900 and 390x780.
- [ ] **Dissolve shader.** `dissolve.vertex/fragment.wgsl`, a `Dissolve` class in `engine/effects/`, `BEAM_COLOUR` shared with `arms.fragment.wgsl`; unit test for the progress curve and colour, a story.
- [ ] **Targets dissolve.** `StreetSet` husks and hurled things use it on `SHOT-dissolving`; respawn rules unchanged.
- [ ] **Recoil and recharge.** `player/body/acts.ts` gains `recoil`, `recharge` (arm); the lens dip in `rush.ts` capped; tests of the poses and the cap.
- [ ] **Reduced motion.** Dissolve is a fade in the same colour, no sparks; `kill` still works as one word; a test.
- [ ] **Docs.** `features/opening.md`, `features/wrist.md` updated; `AGENTS.md` stays under 150 lines.

## Verify

- `pnpm vitest --run src/lib/visit src/lib/player src/lib/engine`, `pnpm check`, `pnpm lint`, `pnpm depcruise`, then `pnpm verify`.
- Captures at 1600x900 and 390x780 (`chrome-headless-shell --mute-audio`): the charge on the crosshair, a husk mid-dissolve.

## Review

Empty until the plan is `reviewing`.
