# Quality review

[Documents](README.md) · Evidence tables: [features/architecture-review.md](features/architecture-review.md) ·
Rules it is measured against: [CODEQUALITY.md](CODEQUALITY.md)

First pass (owner, 2026-12-17): analysis only, no code changed. The aim is OOP that scales and
game-like structure. Every claim links to its line; findings are proposals until the owner says so.

## 1. God classes

| Class                                                       | Lines | Mixed in it                                            |
| ----------------------------------------------------------- | ----- | ------------------------------------------------------ |
| [Synth](../src/lib/kit/audio/synth/synth.ts)                | ~540  | split (plan 04): effects table, primitives             |
| [CityRealm](../src/lib/visit/city/metropolis/metropolis.ts) | ~1410 | split (plan 04): atmosphere, watch, rig, markers       |
| [Story](../src/lib/visit/story/story.ts)                    | ~860  | split (plan 04): chase, tips, lines                    |
| [StreetSet](../src/lib/visit/street/street-set.ts)          | ~1270 | split (plan 04): ride, fight effects, lamps            |
| [WorldHost](../src/lib/app/host/host.ts)                    | ~1030 | split (plan 04): intro, parallax (trips are `warp.ts`) |

Seams and tests per class: [architecture-review.md](features/architecture-review.md#god-classes).

## 2. Singletons (fixed by plan 03, 2026-12-17)

Twelve module singletons are now tokens (`story`: `STORY`, …) built once in the composition root
(`app/game/services.ts`: app, visit and world scopes); `app/index.ts` makes the page's visit scope and
the screens read it from context (`core/lifecycle/scope-context.ts`). Two scopes share nothing
(`app/game/services.test.ts`); ESLint refuses a new exported instance. Memo globals of
constants stay (see [the review](features/architecture-review.md#singletons-and-module-state)).

## 3. Where it breaks the written rules

- Hand teardown: [stage.ts:140](../src/lib/_storybook/stage/stage.ts#L140),
  [place-realm.ts:568](../src/lib/visit/city/places/place-realm.ts#L568) (its hunt and fight are disposed by hand).
- Factory returning an object of functions: `cued` in [synth.ts](../src/lib/kit/audio/synth/synth.ts) returns `{ stop }`.
- Dead code: 724 of 2712 exports are used by no other production file; 74 by nothing at all, not even
  their own file (counting tests as not production; the first number is an upper bound).
- Details, flags, casts: [architecture-review.md](features/architecture-review.md#rule-gaps).

## 4. Proposed plans (not created; the owner chooses)

| #   | Plan                                          | Payoff | Risk | Cover today                                         |
| --- | --------------------------------------------- | ------ | ---- | --------------------------------------------------- |
| 1   | Shared helpers: shell `ok/fail`, ease, motion | medium | low  | every file has a test                               |
| 2   | `GameLoop`, `SystemList`, realm registry      | high   | high | built: [features/app.md](features/app.md#the-frame) |
| 3   | Composition root, drop singletons             | high   | high | per class                                           |
| 4   | Split Synth, shell-fs, Story, CityRealm       | high   | med  | all have tests; `interior.ts` none                  |
| 5   | Rule gaps, dead exports, loose flags          | medium | low  | `pnpm lint`, `pnpm depcruise`                       |
| 6   | Docs and tooling hygiene, tests for big files | medium | low  | `pnpm plans:check`                                  |

Order: 1, 6, 5 are safe starts; 2 before 3; 4 after 2 so the splits land on the new contract.
