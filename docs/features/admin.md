# Admin map

[Documents](../README.md) · [app](app.md)

```mermaid
flowchart LR
  button["☰ menu → State map"] --> map["AdminMap: pick a node"] -->|"stage.jump {to}"| director
  director --> reset["stop machines, forget the visit,<br/>world.reset"] --> prime["set what the target<br/>takes for granted"] --> start["startAt the target"]
```

- On with `ADMIN=true` in `.env`, read at **build** time (`core/runtime/admin.ts`, `vite.config.ts`).
  Off: no button, and the map's code is never fetched. The only skip _buttons_ there were are gone;
  the typed words (`skip`, `ghost`, `blackout`, `cd`) work for everyone.
- A jump goes either way and is the same however you got there: signal, rewards, the log and the
  directory start fresh. A Blackout jump carries every reward. The alias is kept.

| File                        | Holds                                                       |
| --------------------------- | ----------------------------------------------------------- |
| `app/admin/destinations.ts` | The jump nodes, read from each part's data; `keys`; `here`  |
| `app/admin/graph.ts`        | `buildGraph`: the machines view                             |
| `app/admin/tree.ts`         | Pure tree layout: rows, branches, arrows, machine captions  |
| `app/admin/journey.ts`      | The journey view: stages in play order, built from the data |
| `app/admin/admin-live.ts`   | `readLive`, `force`: where each machine is, and move it     |
| `app/admin/AdminMap.svelte` | The SVG graph, fold chevrons, back and next                 |
| `app/game/jump.ts`          | `Target`                                                    |
| `app/game/game.ts`          | `jump`, `prime`                                             |

Each part has its own way in: `createIntrusion(stage)`, `Story.jump`, `ArcadeFloor.jump`,
`hub.jump`, `Blackout.jump`, and in the world `WorldHost.reset`.

- **Keys are state paths** (`core/machine/state-machine.ts`: `pathOf`, `parsePath`, `StateMachine.statePath`): machine
  id and state, pair after pair, joined by `:` (`app:world:stages:opening:story:roam:street:mouth`).
  A state name never holds `:` (a landmark `plaza:harbour` is `plaza.harbour` in its key).
- **The map is built, not listed**: `Game.machines()` gives every machine and the state that
  holds it; each state is a node, each allowed move (`StateMachine.graph()`) an arrow, each `LINKS`
  entry an arrow between parts. A machine whose every state reaches every other (spots, lessons,
  jukebox) is drawn as a row with no arrows. Jump destinations are merged in by key.
- **A tree that grows left to right and reads top to bottom** (`app/admin/tree.ts`, pure and
  tested): a state is a row; the states it holds branch out to its right when it is open. Two
  buttons per state that holds others: the blue chevron (`▸ 7`) **opens and closes it**, the label
  **goes to the state** and closes the map to show it. A state with nothing inside is just the label.
  `⌖ here` opens what holds where you are, `collapse all` closes everything. Hovering a state
  draws the arrows in and out of it (**dashed blue** from where it comes, **solid yellow** to where it goes) (the moves a machine allows, and the ways from one part of the
  visit to another) and says what makes each; a closed state stands for what is inside it. A state
  whose move **leaves its group** has a yellow `→ The fall` chip beside it naming the group it goes
  to (click to scroll there).
- **Two views** (buttons at the top): **journey**, the default, is the visit in the order it is
  played: Hack → Scan → Train → Street → Arcade → Leaving → The turn → Chase → The fall →
  Safehouse → The run → City → Doors → Blackout → Arrival (`app/admin/journey.ts`, built from the
  destinations, so a new beat falls into the stage it follows). **machines** is every state machine
  the app runs, with a caption over each machine's states.
- **Live**: every running machine's exact state is lit (orange) and a state holding one has an
  orange edge. The live list under the header **stays up** (`▾ live · 15 machines running`; click
  it to fold it away); each entry goes to that state (`readLive`, from `runningMachines()` in
  `core/machine/state-machine.ts`; a stand-in is read from the running machines with its id). Read 3 times a second.
- **Go to any state** (click it, or a row of the live list): a node with
  a jump (`Destination`) jumps as before; any other is put there with `StateMachine.force`, which
  ignores the allowed moves (admin only; `live.ts`). A machine that is not running is reached by
  jumping to the nearest place that has a jump, then forcing. Dashed boxes have no jump of their own.
- The address is `/hack?state=app:world:stages:explore`; `readHackState` also reads the old short
  form (`world.explore`) for one release.

**Gotchas**

- A new way from one part to another is added to `LINKS` by hand, except chapters, doors and the
  opening's stretches, which follow their data.

- A new beat, stage, spot, landmark, section or wave appears by itself; `destinations.test.ts`
  jumps to every node both ways. A new beat that takes something for granted sets it in
  `Story.jump`.
- Anything that keeps state from one beat to a later one must clear it on `reset`, or it survives
  a jump back. Components holding a visit's leftovers are keyed on `visit`.
- A jump made before the 3D world is up waits for `world.ready`.
- Beats still run on their clocks once landed (a chase leg moves on by itself).

**Not built:** jumping to a puzzle's step or a waypoint. Every other machine is in the map: those with no handle (`app/admin/admin-parts.ts`: arms, legs, gait, expression, log, scan phase, the puzzles) stand in as fresh machines; the world's own (camera, stance, viewport, each ground's waypoints) appear once the 3D world is built (`Viewport` `onmachines`). The city chapters' puzzles are one node set (all their steps).
