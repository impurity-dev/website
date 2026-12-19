# website

SvelteKit site with a 3D viewport rendered by [Babylon Lite](https://doc.babylonjs.com/lite/)
(`@babylonjs/lite`).

## Requirements

- Node.js and [pnpm](https://pnpm.io/) (the version is pinned in `package.json` → `packageManager`;
  run `corepack enable` to have it picked up automatically).
- A browser with **WebGPU** support. Babylon Lite is WebGPU-only and has no WebGL fallback.

## Developing

```sh
pnpm install

pnpm dev

# or start the server and open the app in a new browser tab
pnpm dev --open
```

## Testing and checks

```sh
pnpm test        # run unit tests once
pnpm test:unit   # run unit tests in watch mode
pnpm check       # svelte-check / TypeScript
pnpm lint        # prettier + eslint
pnpm format      # prettier --write
```

Unit tests run in Node, which has no WebGPU device, so tests that touch the viewport replace
`@babylonjs/lite` with the test double in `src/lib/_test/lite-mock.ts`:

```ts
vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));
```

## Shaders

Babylon Lite's `createShaderMaterial` accepts **WGSL only**. Shader sources live in
`src/lib/components/viewport/shaders/wgsl/` as `<name>.vertex.wgsl` / `<name>.fragment.wgsl`, and are
bundled at build time. Shared code goes in `wgsl/chunks/` and is pulled in with a
`#include<chunk-name>` line, which is inlined once per shader by `ShaderManager`.

Lite prepends a prelude to each stage that provides `scene.*` (view/projection, fog), `shaderSystem.*`
(declared system uniforms such as `world`, `viewProjection`, `cameraPosition`), `shaderUniforms.*`
(custom uniforms) and the `VertexInput` struct (including `world0..world3` for thin instances). Entry
points must be named `mainVertex` and `mainFragment`.

## Building

To create a production version of your app:

```sh
pnpm build
```

You can preview the production build with `pnpm preview`.

## Deploying

A push to any branch runs `.github/workflows/build.yml`: check, lint, test, build. A push to `main`
runs `deploy.yml`, which calls it and then publishes to GitHub Pages. The build is passed the site's path (`/website` for a project site) as `BASE_PATH`.
GitHub must have **Settings → Pages → Source** set to **GitHub Actions**.
