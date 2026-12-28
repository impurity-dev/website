---
status: todo
priority: 17
summary: Review who owns the head's turn: the controller, Parallax, Follow, Gaze and HeadLook all move it.
needs: [review-kill-pipeline]
feature: features/opening.md
---

# Review: `player/feet/character-controller.ts` and the head (`head/parallax.ts`, `head/easing.ts`, `head/head-look.ts`)

## Goal

A camera that spun almost a whole turn after `cd stall` came from `Follow` following something the long way round. Five objects can turn the head, with different rules, in an order nobody states, so a fix in one can start a spin in another.

Owner, 2026-12-28: "everytime I ask to do something, it's making it more glitchy. Give me the major files to review that look really bad and violate our isolation OOP principles." This plan is
the file-by-file review, to be walked through 1:1, and the refactor that follows each decision. **Nothing is changed until the owner has decided each point in "For the 1:1".**

## Evidence (read at 2026-12-28; line numbers move)

- **`character-controller.ts` (709 lines):** does the run, the look back, the dodge cinematics, the climb, the fall, the arcade walk and the train ride. Head state kept here: `looked`, `ahead`, `trunk`, `turned`, `tipped`, `lean`, `turnLean`, `dodgeShown`, `gaze` (a `Gaze`), and `follow()` (l.498) and `eased()` (l.488).
- **Public mutable fields** on the controller: `station`, `directed`, `ground`, `sent`, `homing`, `glide`, `guided`, `riding`, `falling`, `plunged`, `lean`, `turnLean`, `trunk` (the last was added 2026-12-28 for the legs).
- **`Parallax.lookingBack`** (`head/parallax.ts` l.78-110) decides the look from a priority chain of six things (`aimed`, `pouncer`, `mouth`, `moment`, `chaser`, `want`) with their own `amount` (`AIM_HELD` 1, `POUNCE_HELD` 0.6, `LOOKBACK_HELD` 0.8, `MOMENT_HELD` 0.4), then hands one `at` to `Follow`. Which wins is a ternary chain.
- **`Follow`** (`head/easing.ts`): a spring with `full` unwrapped; now clamped by `LOOK_MOST` (a stopgap).
- **`Gaze`**, the tween for named looks, is a second smoother in the same file, and `HeadLook` a third entry point.
- **Interface to the street:** `world: { behind(): Pursuit | undefined }` with `aimed()`, `pouncer()`, `lookback?()`, `moment()`, `chaser()`: five functions on one object.

## What it breaks

Rules this review measures against (`AGENTS.md`, `docs/CODEQUALITY.md`, owner 2026-12-28 plan 07 review): one owner for each thing that has
stages; objects with members, never a function returning an object of functions; a class takes `props` and reaches other
objects only through a narrow, typed surface, never the whole parent; change things over the buses, not by calling rule
objects; a kind is a class that knows what it does, never a string another file switches on.

- No single owner of the head's yaw: the result is the sum of several springs and tweens applied in a fixed call order.
- A controller that is feet, head, cinematics and fall in one class.

## Spec

```mermaid
flowchart LR
  wants["Looks wanted<br/>aim, pouncer, mouth, moment, glance, named place"] --> pick["HeadIntent<br/>one winner each frame, with an amount and a reason"]
  pick --> follow["Follow (the only spring)"]
  follow --> head["head pose"]
  feet["Feet (run, climb, fall)"] --> rest["rest pose"]
  rest --> follow
```

- **`HeadIntent`**: one object that gets every look wanted (priority is a table, with the reason named for the trace in plan 11) and gives `Follow` one target.
- **Feet split off:** `RunFeet`, `ClimbFeet`, `FallFeet` and `ArcadeFeet` as classes behind one `FeetPart` interface; `CharacterController` only picks.
- `Gaze` and `Follow` become one spring with a shape (named place vs followed thing).

## For the 1:1

Each is a decision for the owner before any code moves:

1. One spring (`Follow`) for every look, or keep `Gaze` for named places because its tween reads better?
2. Is the 2.6 rad limit right? A shot at something directly behind needs the whole turn (`amount` 1 allows π).
3. Split the controller by ground (`Ground` already has 3 values), or by job (run, climb, fall)?

## Tasks

- [ ] **1:1 decisions** recorded here.
- [ ] **`HeadIntent`** with the priority table; tests for each pair of looks competing.
- [ ] **One head spring**; the `LOOK_MOST` stopgap replaced by the real rule.
- [ ] **Controller split**; no file in `player/feet` over 400 lines.
- [ ] **Sweep:** with plan 11's harness (`docs/plan/11-chase-audit.md`), no frame turns the head more than `MAX_SWING`, no look is held round for more than 2.6 rad short of an aim, on every way.
- [ ] **Docs:** `features/player.md`, `features/movement.md`, `features/cinema.md`.

## Verify

- `pnpm vitest --run src/lib/player`, `pnpm test:integration`, `pnpm verify`.
- By eye, the owner's: `cd stall`, `cd club`, the look back at the turn into the alley, a kill at something behind you.

## Review

Empty until the plan is `reviewing`.
