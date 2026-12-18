---
status: inprogress
priority: 12
summary: Inject what classes build for themselves (hubs, directors, factories, sims, shader library), grow Scope with lifetimes, override and cycle checks, and guard it in ESLint and `app/services.test.ts`.
needs: []
feature: features/app.md
---

# Dependency injection sweep

## Goal

Owner, 2026-12-18: classes should not `new` their collaborators; they receive them. Anything shared,
shareable or mocked in a test is injected; only internal details (values, data builders, errors)
are built in place. The container is `core/scope.ts` grown, not a library: no decorators, no
reflection (owner: no decorators).

## Spec

```mermaid
flowchart TD
  q1{"Shared, shareable,<br/>or mocked in a test?"} -->|yes| inj["inject: token in a Scope, or a prop"]
  q1 -->|no| q2{"Value / private detail?<br/>Tally, Spring, Float32Array, Error, Blocks"}
  q2 -->|yes| keep["new in place is fine"]
  q2 -->|"no: behaviour or I/O"| inj
```

| Need                                     | Pattern                                                   | Where                        |
| ---------------------------------------- | --------------------------------------------------------- | ---------------------------- |
| One per page / visit / world             | Scoped singleton (`Scope.provide`)                        | `app/services.ts`            |
| New each time (a skin, a session)        | Transient: `provide(T, f, { lifetime: 'transient' })`     | `core/scope.ts`              |
| One per Babylon engine (voxels, shaders) | Scene scope, a child of world made once the engine exists | `app/services.ts`            |
| A class gets its deps                    | Constructor injection through `props`                     | every class                  |
| Tests and mocks                          | `scope.override(token, factory)` before first `get`       | `core/scope.ts`, `lib/test/` |
| A family built at runtime (realms)       | Factory token returning `(args) => T`                     | `visit/city`                 |

Rejected: module singletons (banned already), a service locator inside classes (classes never see
`Scope`; only composition roots and `serve*` do).

## Tasks

- [x] Plan doc and `docs/features/app.md` section.
- [x] `Scope`: lifetimes, `override`, cycle detection, `validate()`, with tests.
- [x] Inventory of `new X(` in classes, each row inject or keep with a reason, in `docs/features/app.md`.
- [x] App scope: `AtmosphereMachine`, `AudioDirector` provided, `Game` receives them.
- [x] Visit scope: `Hub`, `AmbushDirector`, `Explorer` factory, `City` (`Env`, `Telemetry`), `Processes`.
- [x] Scene scope: `ShaderLibrary` and `VoxelFactory` once per engine; skins and structures receive them.
- [x] World host parts (`FramePerf`, `Intro`, `BuildIn`, `HeadLook`, `CharacterController`, `Parallax`) and viewmodel actors injected.
- [x] Every class's parts through `make` (`core/make.ts`): the sets, the host, the sub-parts, the sims and the sound; guarded by ESLint.
- [x] `Settings` made once by the layout and shared with `/resume` and the game page (`visitOf`); `StageCanvas.svelte` stays a root.
- [x] `lib/test/game-parts.ts`, `story-scope.ts` rebuilt on the scopes with `override`.
- [x] Guards: ESLint (`no-restricted-syntax` for `new` of a part, `no-restricted-imports` for `Scope`), `app/services.test.ts` (every token provided), and planted bugs in `scripts/mutations.mjs`.
- [x] `docs/CODEQUALITY.md` and `docs/features/app.md` updated.

## Verify

- `pnpm vitest --run src/lib/core`, `pnpm test:changed`, `pnpm check` while editing.
- `grep -rEn "new (Hub|AmbushDirector|Explorer|Env|Telemetry|VoxelFactory|ShaderLibrary|AtmosphereMachine|AudioDirector)\(" src/lib | grep -v "test\|exhibits\|stories\|services.ts"` is empty.
- `pnpm verify`; captures of the opening, street and city at 1600x900 and 390x780 (`--mute-audio`); `/resume` with JS off.

## Review

Filled in when the work reaches `reviewing`.
