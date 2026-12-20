---
status: todo
priority: 3
summary: Remove `Make` (`core/make.ts`, `MAKE`, every `make?: Make` prop and `this.make(X, …)` call); a collaborator a test must fake is injected through the constructor, any other is made with `new` where it is used.
feature: features/testing.md
---

# Remove `Make`: inject what a test must fake, `new` the rest

## Goal

Owner, 2026-12-20: `Make` "should NOT exist at all". The rule it replaces: when a class writes
`new X()` for a part of itself, ask whether a test needs to fake or record `X`. If it does, `X` comes in
through the constructor (the class's `props`), built by whoever composes it. If not, the class makes it
directly with `new`. There is no third way, and no maker passed around.

Today (measured 2026-12-20): `core/make.ts` (`Make`, `construct`, the `MAKE` token provided in
`app/services.ts`); `make?: Make` on 56 prop types; 210 `make(Class, props)` calls in 59 non-test files; 108
test files mention `make` or `construct`; ESLint's `no-restricted-syntax` (`eslint.config.js`, `WRITTEN`)
fails any `new Capitalised()` outside the `VALUES` list with "Make a part through `make(...)`", and four
files carry `eslint-disable … a factory` for it.

| Layer                 | `make(` calls | Non-test files | Test files touching it |
| --------------------- | ------------- | -------------- | ---------------------- |
| `core`                | 9             | 7              | 5                      |
| `engine`              | 4             | 4              | 8                      |
| `sims`                | 37            | 13             | 17                     |
| `kit`                 | 12            | 4              | 18                     |
| `visit`               | 106           | 18             | 15                     |
| `player`              | 24            | 5              | 5                      |
| `resume`, `app`       | 10            | 5              | 16                     |
| `_storybook`, `_test` | 8             | 3              | 0                      |

## Spec

### The rule, per site

```mermaid
flowchart TD
  site["`this.make(X, props)` or `make?: Make`"] --> q{"Does a test need to fake,<br/>record or stub X?"}
  q -->|"yes: Babylon scene or mesh, audio, worker, timer,<br/>randomness, a bus, a service, a machine a test drives"| inject["X (or its interface) is a prop of the class;<br/>the composition root builds it"]
  q -->|"no: pure rules, a value, a helper the test runs for real"| direct["`new X(props)` in the class"]
  inject --> root["composition root: `app/services.ts`, a `*Parts` factory<br/>for what needs a scene made late, a test's own setup"]
```

- **Inject** means a typed member of the class's one `props: ClassProps` (AGENTS.md): the instance, or a
  small interface of what the class uses of it. Never a `() => T` closure and never a class that makes
  other things for it (that is `Make` again).
- **Direct** means `new X(…)` in the field or constructor, and the test runs the real one. A class that
  is only a helper of its owner (`Spring`, `Ramp`, `CanvasListeners`, `HeadActor`, `ArmActor`, `NavAgent`
  made inside the walker) is direct unless a test of the owner needs to observe it.
- **Late parts.** What cannot exist before the scene does (`CameraRig`, `ViewModel`, `Wormhole`,
  `Renderer`) stays behind a `*Parts` object (`WorldParts`, `PlayerParts`): the class takes the parts
  object, a test overrides one member. These are the one kind of factory kept, because their input
  arrives after the class is built. They name the thing they make (`rig`, `viewModel`), they are not a
  generic maker, and `new` appears only inside them (their file keeps the existing
  `eslint-disable … a factory` comment).
- **The composition root builds.** `app/services.ts` (the scopes), `WorldParts`, `PlayerParts` and a test's
  `setup()` are where injected things are made. A class far from a root gets the instance handed down by
  its parent, which is itself injected or direct by the same rule.
- **Never inject to avoid a decision.** If no test fakes it, it is direct; pass-through props that exist
  only to be forwarded to a child are removed.

### What goes

- `src/lib/core/make.ts`, `MAKE` in `app/services.ts` and `app/world/Viewport.svelte`, every `make?: Make`
  and `protected readonly make: Make`, every `props.make ?? construct`, every `make: this.make` forwarded.
- The `NewExpression … Make a part through make(...)` rule in `eslint.config.js`. Kept: the exported
  instance rule, `DisposableManager` → `Lifecycle`, the window rule. The `VALUES` list is no longer a
  list of what may be `new`ed, so it is deleted with the rule.
- In tests: every `make`/`construct` recorder and fake maker. A test that watched `make` to see a part
  built now passes the fake part in (inject sites) or reads the real one (direct sites).
- AGENTS.md "Words in the code" (`create*` … ) keeps its line; the sentence naming `make(Class, props)`
  in `docs/CODEQUALITY.md` is replaced by the rule above; the `workflow` skill's mention, if any.

### Order, so each step is green

Leaf layers first, so a parent is edited once, after its children no longer take `make`.

1. `core`, `engine` (no class there takes a layer above).
2. `sims`, `kit`, `resume`.
3. `visit` (106 calls: `story`, `street`, `city`, `arcade`, `later`, one chapter at a time).
4. `player`, then `app` (`WorldHost`, `Warp`, `Intro`, `Runner`, `Game`, `services.ts`).
5. `_storybook`, `_test`, the lint rule, the files above.

A class changes in one commit with its tests and all its `new` sites.

### Not built

Behaviour changes; replacing `*Parts` with a DI container (the owner kept hand-written wiring); a lint
rule that decides "would a test fake it" (it is a review judgement: say it in the commit when a part is
made directly although it touches Babylon, audio or time).

## Tasks

- [ ] 1. **Inventory:** list every `make(` / `make?: Make` site per layer into this file's appendix (class,
      part, inject or direct, one line why). The owner reads it before step 2 (the choice per site is theirs
      to overrule; their word is not a plan item to skip).
- [ ] 2. **`core`, `engine`:** convert; tests beside them updated.
- [ ] 3. **`sims`, `kit`, `resume`:** convert; tests updated.
- [ ] 4. **`visit`:** one chapter per commit; `city` parts each their own.
- [ ] 5. **`player`, `app`:** `PlayerParts`/`WorldParts` stay for the late scene parts; `Game` and
      `services.ts` become the roots that build what is injected.
- [ ] 6. **Delete** `core/make.ts`, `MAKE`, the ESLint rule and `VALUES`, the four factory disables that
      only existed for it (keep those on `*Parts`).
- [ ] 7. **Guards:** a test that no source file imports `core/make` or declares a `Make` type; the prop
      rule (one `props` parameter) is already linted.
- [ ] 8. **Docs:** `docs/CODEQUALITY.md`, `AGENTS.md` (Code rules), `docs/features/testing.md` (how a test
      fakes a part: pass it in); `docs/features/player.md` loses its `make` mentions.

## Verify

- `rg "core/make|\bMake\b|\bconstruct\b|MAKE" src` finds nothing; `pnpm lint` (knip: no dead exports),
  `pnpm check`, `pnpm test:changed` after each task.
- `pnpm verify` passes (integration and e2e jumps).
- Behaviour unchanged: the e2e jump specs; captures at 1600x900 and 390x780 of the opening and the city
  compared with `main`, then delete captures, preview server and scratch files.

## Review

Not written yet: this plan is `todo`.
