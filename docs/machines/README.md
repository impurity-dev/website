# State machines

[Documents](../README.md)

Everything with stages runs on one class, `src/lib/core/machine/state-machine.ts`:

- every machine is an `XMachine` of `XState` classes (`State`: `to`, `enter(from, params)`, `exit(to)`,
  `on`, `child`); a loading state is an `XLoadableState`. `machine-naming.test.ts` holds the names;
- each state lists where it may go; any other move throws;
- a move hands params to the next state (`go(to, params)`, `moveTo(state, params)` from a handler,
  what `exit` returns), typed by the machine's param map: the blackout is entered with `held`;
- the rules live in each state's handlers, per event;
- a state may hold a child machine: entering starts it, leaving stops it, and events are offered
  to it first;
- a move or event raised mid-move waits until the move is done;
- `startAt` begins in a named state without a move, and `force` moves to any state whatever the
  allowed moves say; only [the admin map](../features/admin.md) uses them.

| File                                         | Machines                                                                                 |
| -------------------------------------------- | ---------------------------------------------------------------------------------------- |
| [app.md](app.md)                             | app, stages, world link, mood (with where and jukebox), ear, locale, identity scan       |
| [opening.md](opening.md)                     | break-in, story beats, crew tips, places explored, arcade lessons, puzzle                |
| [city.md](city.md)                           | hub, chapter, ambush, the eye's sweep, avatar, map                                       |
| [watcher-and-fight.md](watcher-and-fight.md) | the Watcher's round, challenge and presence; the Blackout                                |
| [view.md](view.md)                           | camera, stance, 3D world's lifecycle, scan phases, terminal log, wrist, call, expression |

A state's **path** is its ancestors' machine ids and states, pair after pair, joined by `:`
(`app:world:stages:opening`); `StateMachine.statePath` and `parsePath` in `core/machine/state-machine.ts`. A state name
never holds a `:`.

**Keep these true.** When a state or move changes in code, change its diagram with it.
`StateMachine.graph()` gives the allowed moves; the diagrams label each with what causes it.

## Who holds whom

A solid arrow is a child (it runs only while its parent is in that state). A dotted arrow is a
part ticked or owned by something else, not a child in the machine sense.

```mermaid
flowchart TD
  app["app"] -->|"in world"| stages["stages"]
  stages -->|"in opening"| story["story (a state per beat)"]
  stages -->|"in blackout"| fight["fight"]
  story -->|"in roam"| street["street (a state per spot)"]
  story -->|"in arcade"| floor["arcade floor"]
  floor --> room["arcade room (a state per spot)"]
  floor --> lessons["lessons"]
  lessons -->|"lesson on offer"| puzzle1["puzzle"]

  director(["Game"]) -.-> app
  director -.-> mood["atmosphere"]
  mood -->|"in calm"| where["where"]
  where -->|"in arcade"| jukebox["jukebox"]
  director -.-> link["world-link"]
  director -.-> hub["hub"]
  director -.-> chapter["chapter"]
  chapter -->|"in investigating"| puzzle2["puzzle"]
  director -.-> ambush["ambush"]
  ambush -.-> sweep["sweep"]
  director -.-> avatar["avatar"]
  story -.-> crew["crew tips"]

  watcher(["Watcher"]) -.-> round["watcher (its round)"]
  round -->|"in locked"| trial["trial"]
  watcher -.-> presence["presence"]

  entry(["WorldHost"]) -.-> camera["camera"]
  camera -->|"in resting"| stance["stance"]

  other(["on their own"]) -.-> misc["intrusion · scan · scan-phase · viewport · log · map"]
```

Outside the machines, on purpose: the boot script's timing, the waves inside the fight (an
index), the drone and service outage timers, and the city engine's own loops (the résumé lab reads
it: [city-system](../features/city-system.md)).
