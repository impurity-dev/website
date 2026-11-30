# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

Package manager is **pnpm** (pinned via `packageManager` in `package.json`). Do not use bun/npm.

```sh
pnpm dev                 # Vite dev server (port 5173)
pnpm build               # production build
pnpm check               # svelte-kit sync + svelte-check (TypeScript)
pnpm lint                # prettier --check + eslint
pnpm format              # prettier --write
pnpm test                # vitest --run (all tests once)
pnpm test:unit           # vitest watch mode

pnpm vitest --run src/lib/components/terminal/terminal.test.ts   # single file
pnpm vitest --run -t "EventBus"                                  # by test name
```

Vitest config lives in `vite.config.ts` with two projects: `server` (Node env, `src/**/*.{test,spec}.ts`) and `client` (`*.svelte.{test,spec}.ts`). Global settings: `expect.requireAssertions: true` (every test must assert), `clearMocks`, `unstubGlobals`, `unstubEnvs`.

## Architecture

SvelteKit (Svelte 5 runes, Tailwind v4 with a custom `hacker-*` theme in `src/routes/layout.css`) single-page app styled as a retro terminal, with a 3D WebGPU viewport.

### App flow
`src/routes/+page.svelte` switches on `appState.status` (`BOOT` → `LOGIN` → `READY`), a svelte store in `src/routes/state.ts` persisted to `sessionStorage`; transitions are in `src/routes/actions.ts`. In `READY`, `Interactive.svelte` renders the `Viewport` (dynamically imported, client-only) above the `Terminal`.

The terminal and viewport communicate only through a typed `EventBus<Events>` (`src/lib/components/events/bus.ts`) created in `+page.svelte`. E.g. the terminal `cd` command emits `goto`, which `ViewportManager` forwards to `EntryController.goTo`. Terminal commands are defined in `Terminal.svelte` and dispatched by `TerminalManager` (`terminal/terminal.ts`).

### Viewport (Babylon Lite)
Rendering uses **`@babylonjs/lite`** — a WebGPU-only, tree-shakable, functional API (factory functions + plain data, explicit `addToScene`/`removeFromScene`, `registerScene` then `startEngine`). It is **not** `@babylonjs/core`; don't use core class APIs (`new Scene`, `MeshBuilder`, `Vector3`, `Effect.ShadersStore`, inspector, etc.). Matrices are plain `Float32Array`s in Babylon layout; helpers are in `viewport/shared/math.ts`.

Lifecycle (`viewport/Viewport.svelte` → `manager.ts`):
1. `createEngine` → `createSceneContext(engine, { defaultRenderTask: false })`.
2. `ViewportManager.run()`: `controller.onEnter()` builds content → `onBeforeRender` drives `controller.onUpdate(seconds)` → `registerScene` → `controller.onRegistered()` → `startEngine`.
3. `dispose()`: `stopEngine` → `controller.onExit()` → `disposeScene` → `disposeEngine`.

Content must be added before `registerScene`. `EntryController` (`controllers/entry.ts`) owns a `CameraController` (free camera) and an `EnvironmentManager`, which composes:
- `RenderingManager` — owns the **frame graph** (because the default render task is disabled): MSAA HDR scene render task → bloom post-process → image-processing (ACES) task to the swapchain; also fog (`setFog`), clear color, lights, and the sky shader. Bloom uniforms are pushed in `onRegistered`.
- `OceanManager` — one thin-instanced voxel box with the ocean shader.
- `LightningManager` — raymarched cloud volume (alpha-blended).

Each manager tracks cleanup with `DisposableManager` (`shared/disposable.ts`). `environments/core.ts` (`CoreManager`) and `environments/sdf.ts` are currently unused utilities; `state/state-machine.ts` is also not wired in yet.

### Shaders
Lite's `createShaderMaterial` accepts **WGSL only**. Sources are in `viewport/shaders/wgsl/<name>.{vertex,fragment}.wgsl`, bundled via `import.meta.glob(..., { query: '?raw' })` in `shaders/manager.ts` and added to the `SHADERS` list. Shared code lives in `wgsl/chunks/` and is pulled in with a whole-line `#include<chunk>` (include-once; resolved by `shaders/compose.ts`). WGSL has no overloading, so chunk function names must be unique (e.g. `hash3`/`noise3`).

Lite prepends a prelude to each stage — user WGSL must not redeclare these:
- `scene.*` (scene UBO: `viewProjection`, `view`, `vEyePosition`, `vFogInfos` = (mode, start, end, density), `vFogColor`)
- `shaderSystem.*` — system uniforms listed by name in the material's `uniforms` (`world`, `view`, `viewProjection`, `worldViewProjection`, `cameraPosition`, …)
- `shaderUniforms.*` — custom uniforms declared as `{ name, type, defaultValue }`
- `struct VertexInput` — declared `attributes` plus `world0..world3` for thin-instanced meshes

Entry points must be `mainVertex(input: VertexInput)` and `mainFragment(input: VertexOutput)`; each stage declares the same `VertexOutput` (shared via a `*-varyings` chunk). Avoid single-letter module-scope identifiers (the prelude's scene struct is named `a`). Every `shaderUniforms.X` / `shaderSystem.X` read in WGSL must be declared on the material — tests enforce this.

### Testing Lite code
Node has no WebGPU, so viewport tests mock Lite with the shared double:

```ts
vi.mock('@babylonjs/lite', () => import('$lib/test/lite-mock'));
```

`lite-mock.ts` provides `vi.fn` factories returning plain objects plus `createFakeScene()`. `$lib/test/shader-uniforms.ts` has helpers for the uniform-declaration checks. When mocking classes whose methods are arrow-function fields, use explicit `vi.mock` factories (automock does not cover instance fields).
