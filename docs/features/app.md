# App flow, machines and messages

[Documents](../README.md) · Diagrams of states: [app](../machines/app.md), [all](../machines/README.md)

## Two ways in

```mermaid
flowchart LR
  load["fresh load of /"] --> chooser["Chooser"]
  chooser -->|terminal| boot["boot: break-in"] --> scan["identity scan"] --> world["world + docked terminal"]
  chooser -->|plain| resume["/resume"]
  world <-->|"resume / hack, asks y/N"| resume
```

- `/` asks every fresh load, and saved state never picks the first screen: the server can't see it, so
  the chooser would flash. The chooser is its own feature: [landing](landing.md).
- The address follows the app machine (`app/hack-url.ts`): `/` on the chooser, then
  `/hack?state=boot`, `scan`, `world.<scene>` (`hackAddress`; `/hack` is the same page, a route of its own so the address can be reloaded or shared). `/resume` is its own page, whose top directory is the owner's home: `cd ..` from there asks y/N and returns to the landing page (`resume-commands.ts`).
- The terminal version always starts at the break-in. Only coming back from `/resume` in the same
  visit carries on (the machine lives in memory).
- Over the visit there is one button, `app/screens/Menu.svelte`: volume (0 mutes), the plain
  résumé and, with `ADMIN`, the [state map](admin.md).
- Pages outside the game enter through `app/enter.ts`, which loads the game's code on request.
- `+page.svelte` draws `$experience.app`; in the world, the scene's entry in `SCENES`.

## The director

`app/director.ts` is the machine of machines. Each scene's machine is its child, so
`experience.app.path()` reads like `app:world → scenes:opening → story:arcade → arcade:claw`.

- **Only the director starts or stops a scene** (`scene.*` commands). A scene may end itself and
  the director follows.
- What a scene shows is data (`app/scenes.ts`), never recomputed from flags in a component.
- **One clock** (`app/clock.ts` → `experience.tick`) stops during an identity scan. Components do
  not tick game objects; meters read the `frames` store.
- `createExperience` takes its parts, so tests build a fresh one.

## Machines (`core/machine.ts`)

- Each state lists where it may go; anything else throws. Rules live in its handlers.
- A state may have a child. Parents offer events to the child first; a child mid-move refuses
  (that is how a child reports its end: the parent re-checks the world).
- Stopping a machine counts as a change to its first state.
- Plain values (signal, timers, what was collected) stay plain data.

## Messages

```mermaid
flowchart LR
  ui["panels, terminal, directors"] -->|"command: area.verb"| cbus[(CommandBus)] --> serve["one handler (serve.ts)"]
  serve --> rules["pure rule objects"]
  rules --> publish["app/publish.ts"] -->|"event: area.happened"| ebus[(EventBus)] --> any["any listeners"]
```

- A **command** has exactly one handler, which may refuse; a second handler throws, so release
  on cleanup. `ask` replies with an object (a bare boolean is only yes or no).
- Each part declares its own `messages.ts`; `app/messages.ts` combines them.
- Ask over the bus to change a rule object; reading a store or snapshot is fine. The pure rules
  know nothing of the buses.

| Message                              | Meaning                                                |
| ------------------------------------ | ------------------------------------------------------ |
| `scene.jump`                         | Start afresh anywhere ([admin](admin.md))              |
| `shell.run`                          | Run a line as if typed                                 |
| `shell.aimed`                        | A destination is being typed: its door stirs           |
| `world.travel`                       | Jump (sent by `cd`; never for a click)                 |
| `world.picked`                       | A door was clicked; the terminal runs `cd`             |
| `world.travelling` / `world.arrived` | Letterbox, readout, title card; arrival lines          |
| `map.open` / `map.close`             | The `map` view (`sims/topology`)                       |
| `atmosphere.changed`                 | The visit's mood ([sound and mood](sound-and-mood.md)) |
