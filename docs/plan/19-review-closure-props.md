---
status: todo
priority: 19
summary: Review the closure props across the chase: about 89 callbacks passed where an object with members should be.
needs: [review-head-owners]
feature: features/opening.md
---

# Review: closure props in `street-parts.ts`, `story-chase.ts`, `host.ts`, `frame-systems.ts`, `player.ts`, `parallax.ts`

## Goal

`AGENTS.md`: "anything service-like is a member of an object passed in, never a `() => T` closure prop (plan 07 converts the rest)". The rest are still here, and they are where one object changes another without a visible dependency.

Owner, 2026-12-28: "everytime I ask to do something, it's making it more glitchy. Give me the major files to review that look really bad and violate our isolation OOP principles." This plan is
the file-by-file review, to be walked through 1:1, and the refactor that follows each decision. **Nothing is changed until the owner has decided each point in "For the 1:1".**

## Evidence (read at 2026-12-28; line numbers move)

- **Counts of `x: (…) => …` in props and types (2026-12-28):** `story-chase.ts` 12 (`ChaseHost`), `host.ts` 13, `player.ts` 12, `street-parts.ts` 6, `parallax.ts` 5, `frame-systems.ts` 4, `hunt-rig.ts` 1.
- **Notable:** `ChaseHost` (snapshot, set, emit, say, pace, tell, holds, beat, elapsed, setElapsed, rate, clocked); `Parallax.world: { behind(): Pursuit | undefined }` (aimed, pouncer, lookback, moment, chaser); `FightFx` `takes: { begin }`; `Crew.cleared` assigned after construction (`street-set.ts` l.218); `Pack` `shown` and `view` set by `see`/`watch` calls from outside.
- **Assigned after construction:** `crew.cleared = ...`, `pursuer.glance = ...` (`host.ts` l.410), the sign that the object is not complete when made.

## What it breaks

Rules this review measures against (`AGENTS.md`, `docs/CODEQUALITY.md`, owner 2026-12-28 plan 07 review): one owner for each thing that has
stages; objects with members, never a function returning an object of functions; a class takes `props` and reaches other
objects only through a narrow, typed surface, never the whole parent; change things over the buses, not by calling rule
objects; a kind is a class that knows what it does, never a string another file switches on.

- Service-like closures hide who depends on whom; assigning a property after construction leaves an object half-built.

## Spec

- Each group becomes an interface with members (`ChaseHost`, `Pursuit`, `Takes`) implemented by a class and passed in `props`.
- Anything assigned after construction becomes a constructor prop or a bus event.

## For the 1:1

Each is a decision for the owner before any code moves:

1. Which of these are event handlers (fine as a bus handler) and which are services (become objects)?
2. Do the tests' fakes get easier (one fake class) or harder?

## Tasks

- [ ] **1:1 decisions** recorded here.
- [ ] **`ChaseHost`, `Pursuit`, `Takes`, `Crew.cleared`, `pursuer.glance`** as objects; no property assigned after construction in the chase (a test greps).
- [ ] **ESLint rule** (or a test) that bans `() =>` members in a `*Props` type under `src/lib/{visit,player,app}`, with the remaining ones listed.

## Verify

- `pnpm lint`, `pnpm check`, `pnpm vitest --run`, `pnpm verify`.

## Review

Empty until the plan is `reviewing`.
