---
status: todo
priority: 06
summary: The mouth over the arcade gnashes after you the whole way, blowing things up and eating them, with a cinematic look-back at its tentacles.
needs: [run-and-hurl]
feature: features/opening.md
---

# The mouth pursues

## Goal

Owner, 2026-12-21: the mouth that opens over the arcade should gnash after you the whole way, with small explosions and things dissolving as it closes in, and tentacles from the arcade that you only see by looking back, as a cinematic. Part of the split of the former plan 03 (owner, 2026-12-21: "draft the first pass on 03, feel free to segment the plan further"). Nothing was dropped; the sibling plans are listed in `docs/PLAN.md`.

## The pursuit (`MOUTH-*`, a layer under every node from `SEEN` to `GROUND-FALL`)

```mermaid
stateDiagram-v2
  [*] --> shut
  shut --> opening : SEEN
  opening --> gnashing : jaws apart
  gnashing --> gaining : each run
  gaining --> gnashing : you gain a stretch (a kill, a clean dodge)
  gaining --> lookback : once a leg, at a set moment
  lookback --> gnashing : the head returns
  gnashing --> hidden : RUN-3 begins (the alley)
  hidden --> returning : the second roof is reached
  returning --> gnashing : the first bite
  gnashing --> gone : GROUND-FALL (the fall takes over)
```

## What each node is

| ID                | What happens                                                                                                                                                                                                          |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `MOUTH-opening`   | At `SEEN` the mouth over the arcade (`mouth.ts`, its throat disc) opens to full.                                                                                                                                      |
| `MOUTH-gnashing`  | It keeps gnashing after you (`GNASH.chomp`), not once. It moves down the street with you, always behind, closing the distance as you slow.                                                                            |
| `MOUTH-gaining`   | As it closes it **blows things up and eats them**: small explosions (bursts of cubes with a flash), buildings and cars dissolving at its edge. A hit or late word makes it gain; a kill or clean dodge lets you gain. |
| `MOUTH-lookback`  | Once a leg the head turns to look back, as a **cinematic only** (you never look back in play): tentacles from the arcade doors reach over the street, the mouth in frame, then the head returns.                      |
| `MOUTH-hidden`    | From `RUN-3` to the second roof: out of sight (behind the alley, the climb and the first roof). No heaving, no mouth in the sky, no tendrils; the `gap` still counts but is not drawn.                                |
| `MOUTH-returning` | On the second roof: it comes back over the edge, the first bite, then `gnashing`.                                                                                                                                     |
| `MOUTH-gone`      | At `GROUND-FALL` the street falls away and the fall's own maw takes over.                                                                                                                                             |

## Spec

- **The mouth is a pursuer** (`visit/street/fx/`, `mouth.ts`): its distance behind you is a number
  the story owns (`gap`), moved by hits, kills and clean dodges; the world draws it from that. Pure,
  seeded, tested. Its blasts and dissolves are the street's cubes taken by a seeded schedule near
  it, never more than a cap (`BITES`) and never in front of you.

- Never changes: content is never locked (`skip`, `ghost`, `blackout`, `/resume`, the prompt); no
  clocks under reduced motion; a missed word never ends the visit; first person; no new résumé claims.

Not built: sound design for the mouth (flagged here, not done).

## Built on plan 04 (visor, lock, camera)

Plan 04 is finished (owner, 2026-12-23); what it built is in `docs/features/visor.md`, `docs/features/opening.md` and
`docs/machines/watcher-and-fight.md`. Use these pieces, don't rebuild them:

- **The visor already scans a mouth breaking out** (`StreetSet.sight` with `maw`, tracked with no pid: it tries to lock and glitches). The pursuing mouth keeps that: while it gains, track it the same way, and raise `glitch` alerts as it closes (stronger the nearer); show it on the radar (add a `BlipKind` `maw` if the `scan` diamond does not read).
- **`MOUTH-lookback` goes through `Parallax`/`Follow`** (spring, `MAX_SWING`, `SWING_PACE` for the long turn), never a snap; it is held while the deck is on a lone target (`FrameSystems.onTarget`, `Chase.onTarget`).
- **What it eats dissolves** with `Dissolve` (its own colour, not `BEAM_COLOUR`: it is not your shot), and nothing is outlined round it.
- A mouth high over the street is nearly overhead as you run under it: `Follow`'s steep rule keeps the head from spinning (owner, 2026-12-23); keep `parallax.test.ts`'s overhead case green when placing it.

## Tasks

- [ ] **The mouth pursues.** `gap` in the story, `MOUTH-*` machine, the gnash after you, the explosions and dissolving things (`fx/`), the tentacles from the arcade; tests: the mouth is never ahead of you, never inside a walked way, capped bites.
- [ ] **The mouth on the visor.** Tracked while it gains, `glitch` alerts as it closes, a radar blip; tests in `frame-systems.test.ts`.
- [ ] **The look-back cinematic.** `player/head/glance.ts` once a leg at `MOUTH-lookback`, then returns; never during a dodge or a shot (held); test.
- [ ] **Reduced motion.** No gnash motion; a test.
- [ ] **Docs.** `features/opening.md` updated.

## Verify

- `pnpm vitest --run src/lib/visit src/lib/player`, `pnpm check`, `pnpm lint`, `pnpm depcruise`, then `pnpm verify`.
- Captures at 1600x900 and 390x780: the mouth with an explosion, a look-back.

## Review

Empty until the plan is `reviewing`.
