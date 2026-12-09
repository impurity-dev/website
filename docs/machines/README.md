# State machines

[Documents](../README.md)

Everything with stages runs on one class, `src/lib/core/machine.ts`:

- each state lists where it may go; any other move throws;
- the rules live in each state's handlers, per event;
- a state may hold a child machine: entering starts it, leaving stops it, and events are offered
  to it first;
- a move or event raised mid-move waits until the move is done;
- `startAt` begins in a named state without a move; only [the admin map](../features/admin.md)
  uses it.

| File                                         | Machines                                                                                 |
| -------------------------------------------- | ---------------------------------------------------------------------------------------- |
| [app.md](app.md)                             | app, scenes, world link, mood (with where and jukebox), identity scan                    |
| [opening.md](opening.md)                     | break-in, story beats, crew tips, places explored, arcade lessons, puzzle                |
| [city.md](city.md)                           | hub, chapter, ambush, the eye's sweep, avatar, map                                       |
| [watcher-and-fight.md](watcher-and-fight.md) | the Watcher's round, challenge and presence; the Blackout                                |
| [view.md](view.md)                           | camera, stance, 3D world's lifecycle, scan phases, terminal log, wrist, call, expression |

**Keep these true.** When a state or move changes in code, change its diagram with it.
`Machine.graph()` gives the allowed moves; the diagrams label each with what causes it.

## Who holds whom

A solid arrow is a child (it runs only while its parent is in that state). A dotted arrow is a
part ticked or owned by something else, not a child in the machine sense.

```mermaid
flowchart TD
  app["app"] -->|"in world"| scenes["scenes"]
  scenes -->|"in opening"| story["story (a state per beat)"]
  scenes -->|"in blackout"| fight["fight"]
  story -->|"in roam"| street["street (a state per spot)"]
  story -->|"in arcade"| floor["arcade floor"]
  floor --> room["arcade room (a state per spot)"]
  floor --> lessons["lessons"]
  lessons -->|"lesson on offer"| puzzle1["puzzle"]

  director(["director"]) -.-> app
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

  entry(["EntryController"]) -.-> camera["camera"]
  camera -->|"in resting"| stance["stance"]

  other(["on their own"]) -.-> misc["intrusion · scan · scan-phase · viewport · log · map"]
```

Outside the machines, on purpose: the boot script's timing, the waves inside the fight (an
index), the drone and service outage timers, and the two résumé simulations
([plan item 6](../plan/06-resume-lab.md)).
