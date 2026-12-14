# Storybook

[Documents](../README.md) · Plan: [storybook](../plan/storybook.md) · See also [rendering](rendering.md)

Change one thing on its own, see it at once, then see it in the game. `pnpm storybook` (port 6006);
`pnpm build-storybook` builds it (CI).

```mermaid
flowchart LR
  story["*.stories.svelte<br/>(by its component)"] --> view["StageView<br/>controls to options"]
  view --> canvas["StageCanvas"]
  canvas --> stage["Stage (engine/stage)"]
  stage -->|"createEngine once"| lite["@babylonjs/lite"]
  stage -->|"new scene per mount:<br/>RenderingManager, build, camera"| part["a realm or a model"]
  edit["edit the part"] -->|"Vite HMR: new build"| canvas
```

## Rules

- A component's story sits beside it, `X.stories.svelte`, in svelte-csf (built into Storybook 11: `defineMeta` from `@storybook/sveltekit`). Every `.svelte` has one
  (a story may cover two: `Art`, `Places`).
- Stories import only what their folder may (`architecture.test.ts` checks them like code, doors
  included); they are tooling, so they need no layer of their own.
- Props-only components take their args as they are. Components that listen on a bus take a bus
  from `lib/test/story-bus.ts` and show buttons to emit events. `Terminal` and `Viewport` use the
  game's own `experience.messages`.
- `$app/*` is mocked by the SvelteKit framework; `layout.css` and the fonts come in
  `.storybook/preview.ts`.

## Stage

| Piece         | Is                                                                                                                                                         |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Stage`       | Boots the engine once; each `mount` makes a new scene (pipelines must exist at registration), builds the part, rests the camera on its `rig(t)` or a pose. |
| `StagePart`   | What a stage needs: `update`, `dispose`; a realm is one.                                                                                                   |
| `StageCanvas` | Svelte: remounts the part when `build` or `options` change.                                                                                                |
| `StageView`   | A story's whole frame: `gameRig`, `whole`, `time` (build-in seconds), `href`.                                                                              |

- A new part is a story that passes `build: ({ scene, shaders }) => part`: the factory the game
  uses, so the story and the game cannot drift.
- It drives `Realm.build` itself; `Builder` is in `app/`, which `engine/` may not import.
- Drag orbits, scroll dollies (`CameraController`); `gameRig` rests it where the game does.

## Exhibits, structures, shaders

One thing alone, not a realm. Three sidebar groups, all from lists in `*.exhibits.ts`:

```mermaid
flowchart LR
  list["X.exhibits.ts<br/>Exhibit[] (id, title, build)"] --> own["exhibits/ or structures/<br/>one Story each"]
  list --> sh["shaders/<br/>a Story named for the shader"]
  list --> test["exhibits.test.ts<br/>writes and checks the stories,<br/>every shader, act, pose, structure"]
```

| Group         | Is                                                                                                    | Made by                                                                         |
| ------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `exhibits/`   | an effect, creature or part on a plinth (dark grid floor)                                             | `onPlinth` (`engine/stage/plinth.ts`)                                           |
| `structures/` | a voxel structure: street pieces, wards, wall, skyline, lattice, pods, places, safehouse, arcade room | `blocksExhibit`, `voxelsExhibit`, `cellsExhibit` (`engine/stage/structures.ts`) |
| `shaders/`    | each shader of `SHADERS`, by name, through the class that uses it                                     | the same exhibits, listed under `SEEN`                                          |

- A structure is a function with no world round it (`(blocks: Blocks) => void`, `() => Block[]`,
  `() => Voxel[]`), framed from its own bounds. `exhibits.test.ts` calls each and wants cubes back:
  one that cannot be called alone is not a unit, and is the thing to refactor (the waterfront, wall,
  skyline and arcade room pieces were exported for this).
- Storybook reads stories without running them, so each exhibit is a `<Story>` line written by the
  test: `WRITE_STORIES=1 pnpm vitest --run src/lib/exhibits.test.ts` rewrites the files; without it a
  stale file fails. A new exhibit: add it to its list, rewrite, `pnpm format`.
- A new shader fails the test until `SEEN` places it. `portal`, `city` and `traffic` are in
  `SHADERS`, used by no code, and need the city round them: not shown. `grid` and `bolt` are, plainly.
- Arms hang off the camera and the wormhole is round it, so those exhibits keep it still.
- Shader stories sit beside their owner (`X.exhibits.shaders.stories.svelte`), not in one gallery:
  a unit may only be reached through its door (`architecture.test.ts`).

## Addons

`addon-a11y` and `addon-docs` are installed. Controls, actions, viewport, backgrounds and measure
are in Storybook 11 itself. Not installed: `addon-vitest` (runs stories as tests; every test must
assert), `addon-themes` (one theme), `addon-links`.

## Gotchas

- Storybook 11, which needs SvelteKit 3: its config lives in `vite.config.ts` (no `svelte.config.js`). `$lib` is kept by `alias`, deprecated in Kit 3: move to `#lib` some day.
- Needs a browser with WebGPU; a story that cannot start shows the error over the canvas.
- Singletons (`watcher`, `story`, `blackout`) are shared by every story on the page; the
  `Blackout` stories reset it in `beforeEach`.

## Not built

Controls on exhibits (sliders for uniforms); `portal`, `city`, `traffic` shaders; Storybook's vitest
addon; visual regression; MDX pages.
