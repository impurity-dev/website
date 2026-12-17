---
status: todo
priority: 11
summary: Remove all 13 eslint-disable comments by fixing what each one hides, and forbid new ones.
feature: features/architecture-review.md
---

# No eslint disables

## Goal

Owner, 2026-12-17: remove all the eslint disables. There are **13** `eslint-disable` comments in
`src` (none in `e2e/`, `scripts/` or the config, no `@ts-ignore`, `@ts-expect-error` or `@ts-nocheck`), each
hiding one of four rules. The aim is zero, with a guard so it stays zero. Each one is fixed in the
code, not moved into `eslint.config.js` as a blanket `off`.

## Spec

### The 13, by rule

| Rule                                   | Count | Where                                                                                                                                                                                                                                        | The fix                                                                                                                                                                                                                                                                                                                                                                                                                         |
| -------------------------------------- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@typescript-eslint/no-explicit-any`   | 5     | `engine/stage/controls.ts:119` (Storybook `argTypes`); `kit/explore/place.ts:158` (`PlaceDef<S, any>`); `visit/blackout/wave-spec.ts:58` (`WaveSpec<any>`); `routes/+page.svelte:143` (admin `Map`, `here`) and `:187` (`Viewport`)          | Name the type. Storybook: a local `ArgType` shape (`{ control, description, ... }`), since the engine may not import Storybook. `AnyPlace` and `AnyWave`: make the state parameter `unknown` or a bounded `extends object`, or make the readers generic over `S` only (they read what every place has). The two page imports: type them as `typeof import('...')` of the module they load, or a `Component<Props>` from Svelte. |
| `@typescript-eslint/no-this-alias`     | 2     | `visit/city/metropolis/metropolis.ts:322` (`towerHost`'s `get screen`); `visit/arcade/room/floor.ts:491` (`progress` getters)                                                                                                                | An object with getters over `this` is a class: make `TowerHost` a small class taking the city's `gaze` in its props, and `Progress` a class (or arrow-bound getters from a `private` helper) that reads `room` and `facts`. No `const self = this`.                                                                                                                                                                             |
| `svelte/no-navigation-without-resolve` | 5     | `resume/ResumePage.svelte:68` (anchors and external links); `kit/shell/TerminalView.svelte:231`; `visit/city/places/Record.svelte:30` (external https); `kit/menu/MenuItems.svelte:24` (`resume`); `routes/+page.svelte:69` (`replaceState`) | Route links go through `resolve()` (the rule's own fix). External `https` links and `#` anchors do not belong to the router: one small component, `ExternalLink.svelte` (checks the URL is `https:` and sets `rel="noopener noreferrer"`), and one for section anchors, so the rule sees no raw `href`. `MenuItems` takes the resolved href as a prop already: resolve it there. `+page.svelte:69`: see below.                  |
| `svelte/prefer-svelte-reactivity`      | 1     | `kit/identity/IdentityScan.svelte:53` (`Set<number>` of timers)                                                                                                                                                                              | The set is bookkeeping and never rendered: move the timers into a plain class (`Sleeper`: `sleep(ms)`, `cancel()`, backed by `DisposableManager`), in a `.ts` file where the rule does not apply, and test it with fake timers.                                                                                                                                                                                                 |

### Rules

- **No new disables.** `eslint.config.js` sets `linterOptions.reportUnusedDisableDirectives: 'error'`
  and a rule that forbids the comments outright (`eslint-comments/no-use` from `@eslint-community/eslint-plugin-eslint-comments`,
  or a test in `architecture.test.ts` that greps `src/` for `eslint-disable`, `@ts-ignore`,
  `@ts-expect-error` and `@ts-nocheck`; pick the test, since it adds no dependency).
- **No blanket relaxation instead.** A fix is not `rules: { 'x': 'off' }` for a file or folder.
  `no-undef: 'off'` stays: it is typescript-eslint's own advice for TypeScript projects.
- A fix that needs a new class follows `docs/CODEQUALITY.md` (props object, `DisposableManager`,
  members not function bags) and has a test that asserts.
- **`replaceState` (`routes/+page.svelte:69`):** it already calls `resolve(path)`, so the rule's
  complaint is the first argument being a computed string. Check whether SvelteKit's `replaceState`
  with a resolved path is what the rule wants (`resolve` returns a branded `ResolvedPathname`); if
  the rule cannot see it, narrow the type once in `app/hack-url.ts` where the address is built, so
  the call site passes a value the rule accepts. Do not leave a comment at the call.
- **Not built:** no change to what is drawn or written; link text, targets and `rel` stay as they
  are, and `/resume` still works without JavaScript (the new link components render plain `<a>`).

## Tasks

- [ ] The guard test first, listing today's 13 as its expected failures; it goes green as they go.
- [ ] `no-explicit-any` (5): types named; `pnpm check` clean.
- [ ] `no-this-alias` (2): `TowerHost` and the arcade `Progress` as classes, with tests.
- [ ] `no-navigation-without-resolve` (5): `ExternalLink.svelte` and an anchor component; `replaceState` typed at its source; a check that `/resume` HTML still has the same links (`pnpm check:links` on a build).
- [ ] `prefer-svelte-reactivity` (1): `Sleeper` class and test; `IdentityScan` uses it.
- [ ] `reportUnusedDisableDirectives` on; the guard passing with zero.
- [ ] `docs/CODEQUALITY.md`: "no eslint disables; fix the code" in one line; any doc naming one of these files is updated.

## Verify

- `pnpm lint`, `pnpm check`, `pnpm vitest --run src/lib/architecture.test.ts src/lib/kit src/lib/visit/arcade src/lib/visit/city`.
- `pnpm build` then `pnpm check:build` and `pnpm check:links`; `pnpm e2e` (the chooser, `/resume` and terminal specs touch the links).
- `pnpm verify`; open `/resume` with JavaScript off and click an anchor and an external link.
- Planted bug (CI only): a `// eslint-disable-next-line` added to a source file.

## Review

Filled in when the work reaches `reviewing`.
