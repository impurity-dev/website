---
status: todo
priority: 18
summary: Review WorldHost and FrameSystems: a 668-line host and a 475-line frame loop that reach into each other 90 times.
needs: [review-head-owners]
feature: features/opening.md
---

# Review: `app/host/host.ts` (WorldHost) and `app/host/frame-systems.ts` (FrameSystems)

## Goal

They are the app's wiring, but the chase's decisions (what is locked, what is aimed at, which mouth glitches the picture) live in them, so a chase change lands in app code.

Owner, 2026-12-28: "everytime I ask to do something, it's making it more glitchy. Give me the major files to review that look really bad and violate our isolation OOP principles." This plan is
the file-by-file review, to be walked through 1:1, and the refactor that follows each decision. **Nothing is changed until the owner has decided each point in "For the 1:1".**

## Evidence (read at 2026-12-28; line numbers move)

- **`host.ts`:** 668 lines, 49 imports, about 55 members; it is the registry of every chase callback: `acted`, `shotted`, `alerted`, `tracked`, `hurled`, `pursued`, `comes`, `husks`, `offer`, `paced` (l.328-505), most one-liners forwarding to `this.player`, `this.street` or `this.current`.
- **`frame-systems.ts`:** 475 lines; `this.host.` about 91 times: `host.street` (20), `host.current` (15), `host.hub` (12), `host.jump`, `host.incoming`, `host.player.*`, `host.warp`, `host.shot`, `host.intro.playing`.
- **Chase logic in the frame loop:** `trackIncoming` (l.230), `onTarget` (l.198), `aimedAt` (l.206), `glitchByMouth` (l.245), `pursuit` (l.178), `wreck` (l.172) are chase rules in app code, not in the chase.
- **Hidden ordering:** `register()` (l.104) adds systems whose order matters; no test says which must come first.
- **`FrameSystemsProps = { host: WorldHost; ...}`** (l.64): the whole host as a dependency.
- **Closures as services:** `host.ts` has about 13 `x: (…) => …` members used as callbacks across files; `hunt-rig.ts` one.

## What it breaks

Rules this review measures against (`AGENTS.md`, `docs/CODEQUALITY.md`, owner 2026-12-28 plan 07 review): one owner for each thing that has
stages; objects with members, never a function returning an object of functions; a class takes `props` and reaches other
objects only through a narrow, typed surface, never the whole parent; change things over the buses, not by calling rule
objects; a kind is a class that knows what it does, never a string another file switches on.

- Whole parent as a dependency (`host: WorldHost`); chase rules in `app/`, which AGENTS says is "wiring only".
- Order-dependent systems with no declared order.

## Spec

```mermaid
flowchart LR
  game["Game / Story (events)"] --> bus["buses"]
  bus --> hostparts["ChaseView: locks, aim, glitch<br/>in visit/ or kit/, pure"]
  hostparts --> frame["FrameSystems: runs each in a declared order"]
  frame --> player["Player"]
```

- **Chase frame rules move out of `app/`** (`trackIncoming`, `onTarget`, `aimedAt`, `glitchByMouth`) into the visit/kit unit that owns them, as classes, driven by events.
- **`FrameSystems` takes narrow props** (`street`, `player`, `hub`, `pace`, ...), not `host`.
- **A declared order** (`SYSTEM_ORDER`) with a test.

## For the 1:1

Each is a decision for the owner before any code moves:

1. Do those rules move to `visit/street` (`world.ts` is the only 3D file) or to `kit/watcher`?
2. Should `WorldHost` stop being the object everything calls and become only the wiring (`serve*`)?
3. Which of the 13 closure members stay (event handlers registered on a bus) and which are real service props?

## Tasks

- [ ] **1:1 decisions** recorded here.
- [ ] **Chase rules out of `app/host`**; `depcruise` rule that `app` contains no chase terms.
- [ ] **`FrameSystems` narrow props**, no `host`.
- [ ] **Declared system order**, tested.
- [ ] **Docs:** `features/app.md`, `features/visor.md`.

## Verify

- `pnpm vitest --run src/lib/app`, `pnpm depcruise`, `pnpm verify`.

## Review

Empty until the plan is `reviewing`.
