# Storybook

[Documents](../README.md) · Plan: storybook · See also [rendering](rendering.md)

Change one thing on its own, see it at once, then see it in the game. `pnpm storybook` (port 6006);
`pnpm build-storybook` builds it (CI).

```mermaid
flowchart LR
  story["*.stories.svelte<br/>(by its component)"] --> view["StageView<br/>controls to options"]
  view --> canvas["StageCanvas"]
  canvas --> stage["Stage (_storybook/stage)"]
  stage -->|"createEngine once"| lite["@babylonjs/lite"]
  stage -->|"new scene per mount:<br/>RenderingManager, build, camera"| part["a realm or a model"]
  edit["edit the part"] -->|"Vite HMR: new build"| canvas
```

## Rules

- A component's story sits beside it, `X.stories.svelte`, in svelte-csf (built into Storybook 11: `defineMeta` from `@storybook/sveltekit`). Every `.svelte` has one
  (a story may cover two: `Art`, `Places`).
- Stories import only what their folder may (`scripts/dependency-cruiser.mjs` checks them like code, doors
  included); they are tooling, so they need no layer of their own.
- Props-only components take their args as they are. Components that listen on a bus take a bus
  from `lib/_storybook/story-bus.ts` and show buttons to emit events. `Terminal` and `Viewport` use the
  game's own `game.messages`.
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
- It drives `Realm.build` itself; `BuildIn` is in `app/`, which `engine/` may not import.
- Drag orbits, scroll dollies (`CameraRig`); `gameRig` rests it where the game does.

## Exhibits, structures, shaders

One thing alone, not a realm. Three sidebar groups, all from lists in `*.exhibits.ts`:

```mermaid
flowchart LR
  list["X.exhibits.ts<br/>Exhibit[] (id, title, build)"] --> own["exhibits/ or structures/<br/>one Story each"]
  list --> sh["shaders/<br/>a Story named for the shader"]
  list --> test["exhibits.test.ts<br/>writes and checks the stories,<br/>every shader, act, pose, structure"]
```

| Group         | Is                                                                                                    | Made by                                                                             |
| ------------- | ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `exhibits/`   | an effect, creature or part on a plinth (dark grid floor)                                             | `onPlinth` (`_storybook/stage/plinth.ts`)                                           |
| `structures/` | a voxel structure: street pieces, wards, wall, skyline, lattice, pods, places, safehouse, arcade room | `blocksExhibit`, `voxelsExhibit`, `cellsExhibit` (`_storybook/stage/structures.ts`) |
| `shaders/`    | each shader of `SHADERS`, by name, through the class that uses it                                     | the same exhibits, listed under `SEEN`                                              |

- An object with variables of its own (the environment layer) is a story whose controls are those variables only, through `objectExhibit`; the stage adds no showcase control of its own to it.
- A structure is a function with no world round it (`(blocks: Blocks) => void`, `() => Block[]`,
  `() => Voxel[]`), framed from its own bounds. `exhibits.test.ts` calls each and wants cubes back:
  one that cannot be called alone is not a unit, and is the thing to refactor (the waterfront, wall,
  skyline and arcade room pieces were exported for this).
- Storybook reads stories without running them, so each exhibit is a `<Story>` line written by the
  test: `WRITE_STORIES=1 pnpm vitest --run src/lib/exhibits.test.ts` rewrites the files; without it a
  stale file fails. A new exhibit: add it to its list, rewrite, `pnpm format`.
  The big files (`metropolis/_stories/CityStructures.stories.svelte` 600 KB, `places/` 277 KB) are this output, one
  `<Story>` and its docs per exhibit: never edit them by hand.
- A new shader fails the test until `SEEN` places it. `portal`, `city` and `traffic` are in
  `SHADERS`, used by no code, and need the city round them: not shown. `grid` and `bolt` are, plainly.
- Arms hang off the camera and the wormhole is round it, so those exhibits keep it still.
- Shader stories sit beside their owner (`X.exhibits.shaders.stories.svelte`), not in one gokarts:
  a unit may only be reached through its door (`scripts/dependency-cruiser.mjs`).

## Docs under each story

A section's Docs page opens with what the section is (its exhibits file's header and the list of
its stories); each story then has its own description and a Source tab. The Source tab shows the
code that builds the exhibit and the imports it needs (how the game's class is used), not
`<StageView ...>` (`source.type: 'code'` also stops the "incomplete snippet" warning). Each story's
description (`tags: ['autodocs']`): where the exhibit is made,
and for each class or function it reaches for, its doc comment, `file:line`, and the files that
import it (the game's own use). `lib/_storybook/exhibit-docs.ts` reads these from the source;
`exhibits.test.ts` writes them with the stories (`WRITE_STORIES=1`). Rules:

- Write the doc comment over the class; it is what Storybook shows. No comment, "no description yet".
- Staleness is not a test failure: rewrite after moving a class. A template id (`arm-${act}`) names
  no line, so the file's capitalised imports are listed instead.
- Not covered: stories of Svelte screens (`Avatar`, `Terminal`...), which have no exhibits list.

An **About** panel (`.storybook/manager.ts`, beside Controls and Code) shows the same words for the
story being viewed, so they are read next to the part: Storybook itself gives a Docs page only to a
whole stories file, never to one story.

## Controls

An exhibit with `controls` (`_storybook/stage/controls.ts`, given to `onPlinth` with the `thing` shown)
gets one Storybook control for each variable of that thing, in two groups that never mix:

| Group                              | Is                                                                                              |
| ---------------------------------- | ----------------------------------------------------------------------------------------------- |
| `On the class: Beam`               | A variable of the class itself; the description says where (`BeamShape.power`)                  |
| `Showcase only (not on the class)` | What only the story does to show it: a loop, the layout of panes, the stage's `time`, `gameRig` |

- A `live` control is read every frame (a part reads `values.x` as it runs). Others are things a
  constructor takes: changing one makes the part again.
- `showing` gives the args, `controlsOf` the `argTypes` (the generated stories call both).
- Every exhibit has controls (`exhibits.test.ts` checks it; only the sky, which is the stage's
  own backdrop, has none). A structure is a function of nothing but its own cubes, so its
  controls are those of the skin it is drawn in (`LatticeSkin`, `PlaceSkin`): the colour, the sway,
  the voxel size. A control of another class than the thing shown names it (`of`).

## Addons

`addon-a11y` and `addon-docs` are installed. Controls, actions, viewport, backgrounds and measure
are in Storybook 11 itself. Not installed: `addon-vitest` (runs stories as tests; every test must
assert), `addon-themes` (one theme), `addon-links`.

## Gotchas

- Storybook 11, which needs SvelteKit 3: its config lives in `vite.config.ts` (no `svelte.config.js`).
- Needs a browser with WebGPU; a story that cannot start shows the error over the canvas.
- Screens read their services from the scope context: a story calls `provideStoryScope()`
  (`lib/_storybook/story-scope.ts`), one visit shared by every story on the page; the `Blackout`
  stories reset it in `beforeEach`.

## Not built

`portal`, `city`, `traffic` shaders; Storybook's vitest
addon; visual regression; MDX pages.
