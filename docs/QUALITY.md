# Quality review

[Documents](README.md) · Evidence tables: [features/architecture-review.md](features/architecture-review.md) ·
Rules it is measured against: [CODEQUALITY.md](CODEQUALITY.md)

First pass (owner, 2026-12-17): analysis only, no code changed. The aim is OOP that scales and
game-like structure. Every claim links to its line; findings are proposals until the owner says so.

## 1. God classes

| Class                                                            | Lines | Mixed in it                                                 |
| ---------------------------------------------------------------- | ----- | ----------------------------------------------------------- |
| [Synth](../src/lib/kit/audio/synth.ts#L124)                      | ~1480 | voices, rooms, music; a 45-case `play` switch               |
| [CityRealm](../src/lib/visit/city/metropolis/metropolis.ts#L227) | ~1270 | fog, lanterns, eye, camera poses, markers, picking, weather |
| [Story](../src/lib/visit/story/story.ts#L341)                    | ~1130 | script, fights, quick-time, tips, taunts, ~15 counters      |
| [StreetSet](../src/lib/visit/street/street-set.ts#L195)          | ~1200 | mood, ride and bridge staging, fight effects, lamps         |
| [EntryController](../src/lib/app/world/entry.ts#L118)            | ~800  | camera, walker, travel, perf, realm switching               |

Seams and tests per class: [architecture-review.md](features/architecture-review.md#god-classes).

## 2. Singletons

```mermaid
flowchart LR
  svelte["Svelte screens"] --> s["story, sound, watcher, collection,<br/>wrist, avatar, live, blackout, mapView"]
  dir["Experience (injects some)"] --> s
  dir -.->|"still imports"| av["avatar (director.ts:23)"]
```

Thirteen module singletons ([list](features/architecture-review.md#singletons-and-module-state)), injected only
in part, so a test cannot get a fresh world and two copies cannot coexist. **Pattern:** the
composition root ([app/index.ts:11](../src/lib/app/index.ts#L11)) builds them and passes them down.

## 3. Where it breaks the written rules

- Hand teardown: [stage.ts:140](../src/lib/engine/stage/stage.ts#L140),
  [place-realm.ts:568](../src/lib/visit/city/places/place-realm.ts#L568) (its hunt and fight are disposed by hand).
- Factory returning an object of functions: [synth.ts:670](../src/lib/kit/audio/synth.ts#L670).
- Dead code: 724 of 2712 exports are used by no other production file; 74 by nothing at all, not even
  their own file (counting tests as not production; the first number is an upper bound).
- Details, flags, casts: [architecture-review.md](features/architecture-review.md#rule-gaps).

## 4. Proposed plans (not created; the owner chooses)

| #   | Plan                                          | Payoff | Risk | Cover today                                         |
| --- | --------------------------------------------- | ------ | ---- | --------------------------------------------------- |
| 1   | Shared helpers: shell `ok/fail`, ease, motion | medium | low  | every file has a test                               |
| 2   | `GameLoop`, `UpdateList`, realm registry      | high   | high | built: [features/app.md](features/app.md#the-frame) |
| 3   | Composition root, drop singletons             | high   | high | per class                                           |
| 4   | Split Synth, shell-fs, Story, CityRealm       | high   | med  | all have tests; `interior.ts` none                  |
| 5   | Rule gaps, dead exports, loose flags          | medium | low  | `architecture.test.ts`                              |
| 6   | Docs and tooling hygiene, tests for big files | medium | low  | `pnpm plans:check`                                  |

Order: 1, 6, 5 are safe starts; 2 before 3; 4 after 2 so the splits land on the new contract.
