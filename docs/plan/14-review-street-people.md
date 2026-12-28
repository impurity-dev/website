---
status: todo
priority: 14
summary: Review StreetPeople, which is half of StreetSet in a second file and reaches into it 65 times.
needs: [review-street-set]
feature: features/opening.md
---

# Review: `visit/street/street-people.ts` (StreetPeople)

## Goal

It looks like an extracted object but takes the whole `StreetSet` as `host`, so nothing was actually isolated. It draws the crowd, the pack and the fights' bodies and also moves the rules.

Owner, 2026-12-28: "everytime I ask to do something, it's making it more glitchy. Give me the major files to review that look really bad and violate our isolation OOP principles." This plan is
the file-by-file review, to be walked through 1:1, and the refactor that follows each decision. **Nothing is changed until the owner has decided each point in "For the 1:1".**

## Evidence (read at 2026-12-28; line numbers move)

- **Size:** 351 lines; `this.host.` appears about 65 times, reaching into `pack` (21), `eye` (9), `at` (9), `time` (6), `fightFx` (6), `folk`, `walk`, `steadyLight`, `engaged`, `stared`, `parts`, `looks`, `idle`, `falling`, `fallen`, `along`, `alive`, `whiff`, `turning`, `shown`.
- **Constructor** `constructor(private readonly props: { host: StreetSet })` (l.40): the props are the parent, a circular dependency in everything but the import (`import type { StreetSet }`, l.19).
- **Writes into the parent**: `this.host.engaged = Math.max(0, this.host.engaged - 1)` (l.327).
- **Chase rules inside a drawing class**: `chase()` (l.266+) starts and resets the pack, picks `OUT_OF_ARCADE`, decides the first fight comes from behind (`this.host.at === LEGS[0].id`); `chaserStances` (l.227) mixes drawing with ground-fall rules (`droppedAt`, `DROP.gone`, `this.host.fallen`).
- **Beat checks:** `WATCHING.includes(this.host.at ?? '')` (l.67), `TWITCHING.includes(this.host.at!)` (l.69), `CHASED.includes(...)` (l.268).
- **`process()` mixes two owners** (the fight's `husk` and the kill's `frozen` stance in `FightFx`): `chaserStances` calls `this.process(...)` which calls `fightFx.process`. Two objects hold one body's state.

## What it breaks

Rules this review measures against (`AGENTS.md`, `docs/CODEQUALITY.md`, owner 2026-12-28 plan 07 review): one owner for each thing that has
stages; objects with members, never a function returning an object of functions; a class takes `props` and reaches other
objects only through a narrow, typed surface, never the whole parent; change things over the buses, not by calling rule
objects; a kind is a class that knows what it does, never a string another file switches on.

- The class is not isolated: it can read or break anything in `StreetSet`.
- A drawing object that decides when the pack starts is a rule in the wrong layer ("rules are pure and seeded; screens and 3D read them").

## Spec

```mermaid
flowchart LR
  rules["Pack, FightFx (rules, pure)"] --> bodies["ChaserBodies<br/>stances only, from a ChaserView"]
  clocks["CityClocks (plan 13)"] --> bodies
  bodies --> swarm["FigureSwarm (draw)"]
  chase["ChaseRun<br/>start, reset, first-fight placement"] --> rules
```

- **`ChaserView`** (a small interface: `time`, `eye`, `steady`, `fallenAt(p)`, `shown`): the only thing `StreetPeople` gets, instead of `StreetSet`.
- **`ChaseRun`** (new) takes `chase()`: when the pack starts and resets, where the first fight comes from.
- The `engaged` count moves to whoever owns fights (`FightFx` or the story), not written by a drawing class.

## For the 1:1

Each is a decision for the owner before any code moves:

1. Should the pack and the fights' bodies be one class (`ChaserBodies`) or split in "pack in a mass" and "the one fighting you"? The lunge classes already differ.
2. Who owns "a body is frozen/dissolving": `FightFx.process` (today), or the `Lunge`? (This is the same decision as plan 16.)
3. `regularStances`, `crowdStances`, `passengerStances` are also in this file. Same rework, or only the chasers now?

## Tasks

- [ ] **1:1 decisions** recorded here.
- [ ] **`ChaserView`** replaces `host: StreetSet`; compile-time: `StreetPeople` imports no `StreetSet`.
- [ ] **`ChaseRun`** out of `chase()`; tests: pack starts once per leg, first fight from behind, reset outside the chase.
- [ ] **`engaged`** no longer written by drawing code.
- [ ] **Docs:** `features/opening.md`.

## Verify

- `pnpm vitest --run src/lib/visit/street`, `pnpm depcruise` (a new rule: no file under `visit/street` except `street-set.ts` imports `StreetSet`), `pnpm verify`.

## Review

Empty until the plan is `reviewing`.
