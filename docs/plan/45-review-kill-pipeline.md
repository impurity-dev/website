---
status: todo
priority: 45
summary: Review the kill: four objects each keep their own clock for one kill, held together by timers.
needs: [review-story-chase]
feature: features/opening.md
---

# Review: the kill pipeline (`shot.ts`, `chase-fight.ts`, `fx/fight-fx.ts`, `plunge/pack.ts`, `plunge/lunges.ts`)

## Goal

You have reported kill glitches several times (the attacker's movement, the dissolve, the pack jumping). One kill is told by four objects with four clocks, and they stay in step only because their timers happen to line up.

Owner, 2026-12-28: "everytime I ask to do something, it's making it more glitchy. Give me the major files to review that look really bad and violate our isolation OOP principles." This plan is
the file-by-file review, to be walked through 1:1, and the refactor that follows each decision. **Nothing is changed until the owner has decided each point in "For the 1:1".**

## Evidence (read at 2026-12-28; line numbers move)

- **Shot** (`shot.ts`): phases `charging, holding, firing, dissolving, recoiling, recharging, idle` (l.12) with its own seconds.
- **ChaseFight** (`chase-fight.ts`): `coming, open, killed, struck, evaded`, its own `since`/`clock`.
- **FightFx** (`fx/fight-fx.ts`): `kills` map with `age`, `held` (`DISSOLVE.seconds + KILL.release + 0.2`, l.88), `frozen`/`stood` stances (l.52-55), `landing` queue of `{ wait, run }` closures (l.60), `beams` with `wait/left`, `cleared` with 90 s.
- **Pack/Lunge** (`plunge/pack.ts`, `lunges.ts`): `still`, and (new, 2026-12-28) `frozen`, set by `Pack.stop`, which calls `placed()`.
- **Constants must agree by hand:** `KILL = { windup: 0.3, release: 0.1, after: 0.8 }` (`kill.ts`), the arm's `SHOT_AT` (`player/body/acts.ts`), `DISSOLVE.seconds` 1.1, the shot's `firing`/`dissolving` seconds, `held`'s `+ 0.2`. A change in one shows as a glitch in another.
- **Order dependencies:** `FightFx.kill` pushes a `landing` closure that later calls `pack.stop`, `beams.push`, `takes.begin`, `pack.push`; `Pack.push` mutates the leader (fixed 2026-12-28 to ease). `FightFx.process` returns a stance from three sources (live, `frozen`, `kill.taken` hidden).
- **Closures:** `landing: { wait, run: () => void }[]`; `takes: { begin }` passed as a callback.

## What it breaks

Rules this review measures against (`AGENTS.md`, `docs/CODEQUALITY.md`, owner 2026-12-28 plan 07 review): one owner for each thing that has
stages; objects with members, never a function returning an object of functions; a class takes `props` and reaches other
objects only through a narrow, typed surface, never the whole parent; change things over the buses, not by calling rule
objects; a kind is a class that knows what it does, never a string another file switches on.

- One kill, four owners; an object's data changed by others (`Pack.stop` writing a lunge's `frozen`).
- Behaviour held by timers instead of an owner object (`landing` closures).

## Spec

```mermaid
stateDiagram-v2
  [*] --> aiming
  aiming --> charging: kill typed
  charging --> firing
  firing --> taken: body frozen where it stands
  taken --> dissolving
  dissolving --> gone
```

- **`Kill`** (one object per kill): owns its phases, the frozen body, the beam, the dissolve and the pack's knock; it asks `Pack` only to stop and release a slot. `Shot`, `FightFx.kills`, `held` and `landing` go.
- The phases' seconds in **one table** (`KILL`) read by the arm, the shot, the dissolve and the beam; a test checks the arm's `SHOT_AT` and the dissolve start against it.
- `Lunge` freezes itself (`freeze()` on the kill), `Pack` just asks.

## For the 1:1

Each is a decision for the owner before any code moves:

1. One `Kill` object per kill (including the crew's clear, which has no shot), or keep `Shot` for the deck and add `Kill` below it?
2. Where is the single truth of timing: `kill.ts`'s `KILL`, or the arm's animation (`acts.ts`)? Today the arm leads.
3. May a kill be skipped (no windup) under reduced motion? Today `steady` changes `takes` and `dissolves`.

## Tasks

- [ ] **1:1 decisions** recorded here.
- [ ] **`Kill`** with its machine; diagram in `docs/machines/watcher-and-fight.md`.
- [ ] **One table of kill seconds** and a test that the arm, shot, dissolve and beam agree.
- [ ] **`Lunge.freeze()`** replaces `frozen` assignment from `Pack`.
- [ ] **Sweep test** (`integration()`): killing at every moment of every fight kind never moves the body, never jumps a frame by more than one frame's travel, and ends with the slot released.
- [ ] **Docs:** `features/opening.md`, `features/visor.md`.

## Verify

- `pnpm vitest --run src/lib/visit/street src/lib/visit/story`, `pnpm test:integration`, `pnpm verify`.

## Review

Empty until the plan is `reviewing`.
