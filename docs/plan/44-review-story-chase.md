---
status: todo
priority: 44
needs: [review-up-app-screens]
summary: Review story-chase.ts, 642 lines that still switch on a fight's kind in ten places and hold the shot, the hurls and the pacing.
feature: features/opening.md
---

# Review: `visit/story/chase/story-chase.ts` (Chase) and `chase-fight.ts`

## Goal

Plan 07 turned the pack's lunges into classes, but the story layer that starts and ends the same fights still branches on `spec.kind`. Every new fight kind or fix touches many `if (kind === ...)` lines, which is how a change for one fight breaks another.

Owner, 2026-12-28: "everytime I ask to do something, it's making it more glitchy. Give me the major files to review that look really bad and violate our isolation OOP principles." This plan is
the file-by-file review, to be walked through 1:1, and the refactor that follows each decision. **Nothing is changed until the owner has decided each point in "For the 1:1".**

## Evidence (read at 2026-12-28; line numbers move)

- **Size:** 642 lines, about 29 members, 100 calls to `this.host.*` (the `ChaseHost` type, l.31+, has 14 functions).
- **Kind switches** (a string another class decides on): `fight.spec.kind === 'slide'` (l.185, 196, 560), `kind === 'swarm'` (l.347, 359, 545, 557), `kind === 'block'` (l.356, 363), `['strike','block'].includes(f.spec.kind)` (l.481), `f.spec.kind !== 'block' && !== 'slide'` (l.598), `kind === 'slide' && ++this.slain < SLIDERS` (l.393). `chase-fight.ts` repeats it (`WORDS`, `REACHED`, `FIGHT_SECONDS`, `inReach` for 'slide', `passed` for 'block', `ends` for 'swarm').
- **Shared mutable state handed to states:** `ChaseFight.clock`, `since`, `fighter` are public and written by the state classes (`chase-fight.ts` l.161-163, 100+), so the machine does not own its own data.
- **Global pacing:** `paceFights()` (l.401) computes the world's speed from every live fight, every hurl and the run, and is called from five places (l.365, 374, 445, ...). Anything that changes a fight must remember to call it.
- **One class does six jobs:** run timing (`tick`), quick-time events (`quickTick`, `resolve`), fights (`fight`, `fought`), the shot (`armShot`, `shotMoved`, `fire`), killing (`killing`, `land`, `firstRunning`), offers (`offer`, `offered`).
- **`ChaseHost` is a bag of callbacks** (`snapshot`, `set`, `emit`, `say`, `pace`, `tell`, `holds`, `beat`, `elapsed`, `setElapsed`, `rate`, `clocked`): service-like things as closures, against the rule in `AGENTS.md`.

## What it breaks

Rules this review measures against (`AGENTS.md`, `docs/CODEQUALITY.md`, owner 2026-12-28 plan 07 review): one owner for each thing that has
stages; objects with members, never a function returning an object of functions; a class takes `props` and reaches other
objects only through a narrow, typed surface, never the whole parent; change things over the buses, not by calling rule
objects; a kind is a class that knows what it does, never a string another file switches on.

- A kind is a string another file switches on, not a class that knows what it does (the lunges already show the better pattern).
- A machine's data is written from outside it.
- Hidden global effect (`paceFights`) that every caller has to remember.

## Spec

```mermaid
flowchart TD
  chase["Chase (run timing + offers only)"] --> fights["Fights<br/>one object per fight: PounceFight, StrikeFight, SwarmFight, BlockFight, SlideFight"]
  chase --> hurls["ChaseHurls (exists)"]
  chase --> shot["Shot (exists)"]
  fights --> pace["PaceMix<br/>takes each live thing's pace, gives the world rate"]
  hurls --> pace
  shot --> pace
```

- **A fight class per kind** with `word`, `window`, `ends(kill)`, `smites`, `lines`, `slow`, `pace`; `ChaseFight`'s machine stays but each owns its data (`clock`, `since`).
- **`PaceMix`**: each live fight, hurl and shot registers its pace; `Chase` never calls `paceFights()`.
- **`ChaseHost` as an interface with members** (not 14 closures), passed once.

## For the 1:1

Each is a decision for the owner before any code moves:

1. Is "a class per fight kind" worth it for five kinds, or should a kind be data (`FIGHT_KINDS` table: seconds, word, slow, reach) with only the two that differ (swarm: all at once; slide: in reach) as classes?
2. `quickTick`/`resolve` (the fall's quick-time events) are not the chase. Move out to the fall's own class now?
3. Should the shot live inside a fight (one object per kill, see plan 16) or beside it?

## Tasks

- [ ] **1:1 decisions** recorded here.
- [ ] **Fight classes** replace every `spec.kind` switch; a test greps `story/chase` for `.kind ===`.
- [ ] **`PaceMix`** replaces `paceFights()`; tests: a fight, a hurl and a shot overlapping give the slowest, release in order.
- [ ] **Data owned by its machine:** `clock`, `since`, `fighter` private.
- [ ] **`ChaseHost` interface**, no closure props left in `story/chase`.
- [ ] **Docs:** `features/opening.md`, `docs/machines/watcher-and-fight.md`.

## Verify

- `pnpm vitest --run src/lib/visit/story`, `pnpm test:integration`, `pnpm verify`.
- By eye, the owner's: every fight kind: ☰ menu → State map → group **Chase** → chase1 (pounce), chase2 (strike, block), chase3, chase5 (swarm), chase6 (slide).

## Review

Empty until the plan is `reviewing`.
