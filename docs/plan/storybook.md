---
status: done
priority: 1
summary: Storybook for every Svelte screen, and a Stage that shows one 3D part alone, live.
feature: features/storybook.md
---

# Storybook

## Goal

Owner, 2026-12-13: a Storybook for all the Svelte components, and a reusable Babylon setup, so a
change is made on its own in Storybook and seen, not by replaying the whole scene.

## Spec

See [storybook](../features/storybook.md): colocated `*.stories.svelte`; `engine/stage/` (`Stage`,
`StageCanvas`, `StageView`) boots Lite with one part; Storybook 11 on SvelteKit 3.
Not built: Storybook's vitest addon, visual regression, MDX pages.

## Tasks

- [x] Storybook 11 with `@storybook/sveltekit` and a11y, after upgrading svelte, SvelteKit 3 and adapter-static 4 (config into `vite.config.ts`, `tsconfig.json` extends `$app/tsconfig`, `#lib` kept by `alias`); scripts `storybook`,
      `build-storybook`; `storybook-static` ignored; telemetry off (`.storybook/main.ts`).
- [x] `engine/stage/stage.ts` with `stage.test.ts` (mount, rebuild keeps the engine, one engine
      for two mounts, dispose once).
- [x] `StageCanvas.svelte`, `StageView.svelte`.
- [x] `architecture.test.ts` reads stories as tooling and checks their imports by the same rules.
- [x] A story for every component (props-only, stubbed, real channels for `Terminal`, `Viewport`).
- [x] Stage stories: safehouse, the five places, the city, the hub (city with street and arcade).
- [x] Exhibits (owner, 2026-12-14: each shader, creature and effect alone, not only realms): `engine/stage/plinth.ts`, nine `*.exhibits.ts` with stories, `exhibits.test.ts` (see the feature doc).
- [x] Structures (owner, 2026-12-14: every voxel structure alone; not alone means refactor): street, city, wall, skyline, lattice, pods, places, safehouse, arcade room as `structures/`; pieces exported where they were private.
- [x] Shaders: one story per shader, `shaders/`; `docs/features/storybook.md` says which three are not shown.
- [x] `addon-docs` installed; `staticDirs` for fonts.
- [x] CI runs `pnpm build-storybook` (`build.yml`); esbuild's build script denied in `pnpm-workspace.yaml`.
- [x] Look at every story once in a browser with WebGPU (owner, 2026-12-14: headless Chrome here has no working WebGPU, so the owner looked).

## Verify

- `pnpm vitest --run src/lib/engine/stage src/lib/architecture.test.ts`, `pnpm check`,
  `pnpm format`, `pnpm lint`, `pnpm test`, `pnpm plans:check`, `pnpm build-storybook`.
- `pnpm storybook`, open each story: no console errors; edit a realm file and see the Stage story
  change without a reload; compare one Stage story with the same realm in the game.

## Review

`pnpm storybook` now shows, beyond a story for every screen:

- **`stage/`**: whole realms (safehouse, the five places, the city, the hub).
- **`exhibits/`**: one effect, creature, arm act or leg move alone on a dark floor (the Watcher's eye and drones, people, lattice creatures, beams, rain, the ocean).
- **`structures/`**: every voxel structure alone, camera framed on it (street pieces, wards, wall, skyline, places, safehouse, arcade room).
- **`shaders/`**: each shader by name. `portal`, `city` and `traffic` are not shown: no code uses them.

Adding something: put it in its `*.exhibits.ts` list, run `WRITE_STORIES=1 pnpm vitest --run src/lib/exhibits.test.ts`, then `pnpm format`. See [storybook](../features/storybook.md).

- [x] Sign-off: the owner accepts (2026-12-14).
