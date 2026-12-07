# Admin map

[Documents](../README.md) · [app](app.md)

```mermaid
flowchart LR
  button["☰ menu → State map"] --> map["AdminMap: pick a node"] -->|"scene.jump {to}"| director
  director --> reset["stop machines, forget the visit,<br/>world.reset"] --> prime["set what the target<br/>takes for granted"] --> start["startAt the target"]
```

- On with `ADMIN=true` in `.env`, read at **build** time (`core/admin.ts`, `vite.config.ts`).
  Off: no button, and the map's code is never fetched. The only skip _buttons_ there were are gone;
  the typed words (`skip`, `ghost`, `blackout`, `cd`) work for everyone.
- A jump goes either way and is the same however you got there: signal, rewards, the log and the
  directory start fresh. A Blackout jump carries every reward. The alias is kept.

| File                        | Holds                                                    |
| --------------------------- | -------------------------------------------------------- |
| `app/admin/destinations.ts` | The nodes, read from each part's data; `here` lights one |
| `app/admin/AdminMap.svelte` | The graph, its wires, back and next                      |
| `app/jump.ts`               | `Target`                                                 |
| `app/director.ts`           | `jump`, `prime`                                          |

Each part has its own way in: `createIntrusion(stage)`, `Story.jump`, `ArcadeFloor.jump`,
`hub.jump`, `Blackout.jump`, and in the world `EntryController.reset`.

- A chain is one part's own order. A **wire** is a move into another chain (`LINKS`); hovering a
  node or a wire lights it and says what makes the move.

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

**Not built:** jumping to a puzzle's step; machine internals (camera, gait, log) are not shown.
