# The city

[State machines](README.md) · `visit/city/hub/hub.ts`, `visit/city/ambush/ambush.ts`,
`kit/stealth/sweep.ts`, `visit/city/metropolis/life/avatar.ts`, `sims/topology/view.ts`

## hub (where the journey is)

```mermaid
stateDiagram-v2
  [*] --> arriving
  state "at-door" as atdoor
  arriving --> chapter : begin
  chapter --> atdoor : arrive at a door
  chapter --> finale : arrive at the summit
  atdoor --> chapter : arrive or depart
  atdoor --> finale : arrive at the summit
  finale --> chapter : arrive or depart
  finale --> atdoor : arrive at a door
```

## era (which city stands)

`Metropolis.era`, set by `eraAt(beat)`: the metropolis up to the first safehouse beat, else the necropolis.

```mermaid
stateDiagram-v2
  [*] --> metropolis
  metropolis --> necropolis : the safehouse beat
  necropolis --> metropolis : back to the train (a jump or a new visit)
```

## hunt and fight (the Watcher in a place)

`places/hunt.ts`, one `Hunt` and one `Fight` per `PlaceRealm`. A listing (`ls`, a ping) is sensed, a
read (`cat`) while sensed is hunting, `hide` goes back to sensed, the place's last directory (the
Archive's oldest vault, by the sealed core) corners you and begins the fight.

```mermaid
stateDiagram-v2
  [*] --> quiet
  quiet --> sensed : listed
  sensed --> hunting : read
  sensed --> quiet : time, or left
  hunting --> sensed : hid, or time
  hunting --> quiet : left
  sensed --> cornered : at the end
  hunting --> cornered : at the end
  cornered --> sensed : the fight is over
  cornered --> quiet : left
```

The fight: `cat` parries its beam, `cd` grounds a tendril, `ls` seals the core, each in the time the
eye gives (`FIGHT.window`). A wrong word or a missed turn is a strike; three lose it: signal
(`watcher.scare`, never under `FIGHT_FLOOR`) and the end's landmark for the visit, never a file or a
command. Winning gives nothing.

```mermaid
stateDiagram-v2
  [*] --> idle
  idle --> parry : begin
  parry --> ground : cat
  ground --> seal : cd
  seal --> won : ls
  parry --> lost : third strike
  ground --> lost : third strike
  seal --> lost : third strike
  won --> idle : reset
  lost --> idle : reset
```

## chapter (the crossing in hand, beside the hub)

`investigating` holds the chapter's [puzzle](opening.md#puzzle-the-lessons-and-the-citys-chapters).

```mermaid
stateDiagram-v2
  [*] --> here
  here --> investigating : begin or ran
  investigating --> solved : ran, puzzle solved, or skip
  solved --> emerging : tick
  solved --> crossing : depart
  solved --> there : arrived
  emerging --> crossing : depart
  emerging --> there : arrived
  crossing --> there : arrived
  there --> here : next chapter
```

## ambush (on the way)

```mermaid
stateDiagram-v2
  [*] --> quiet
  quiet --> near : walking up to a watched stretch
  near --> quiet : walked away, or called off
  near --> challenged : seen moving by the eye, or a drone dives
  near --> passing : through and out
  challenged --> passing : got out, or thrown back by the eye
  challenged --> stumbling : caught by a drone
  challenged --> quiet : called off
  stumbling --> passing : reeling over
  stumbling --> quiet : called off
  passing --> quiet : tick
```

A ghost is not hunted: every tick calls it off.

## sweep (the eye's round)

```mermaid
stateDiagram-v2
  [*] --> clear
  clear --> turning : time
  turning --> sweeping : time
  sweeping --> clear : time
  turning --> clear : reset
  sweeping --> clear : reset
```

## avatar (walking the waypoint mesh)

The machine is `Traveller` (`kit/waypoints/nav-agent.ts`), the same for the city, the street, the
chase, the causeway and the arcade, each on a mesh made from its own table of waypoints
(`table.ts`; the city's from its links in `visit/city/metropolis/nav/nav.ts`). Its states are places on the mesh: a state for each waypoint (`at:<id>`), each hop between two (`along:<a>><b>`) and a halt
part way along one (`halted:<a>><b>`). Shown here for the harbour, the edge and the service row;
the others are the same.

```mermaid
stateDiagram-v2
  state "at:harbour" as H
  state "along:harbour>edge" as HE
  state "along:edge>harbour" as EH
  state "halted:harbour>edge" as HH
  state "at:edge" as E
  state "along:edge>service-row" as ES
  state "at:service-row" as S
  [*] --> H
  H --> HE : set-off
  HE --> HH : halt (on foot only)
  HH --> HE : set-off, on to where it was going
  HH --> EH : set-off, back
  HE --> EH : set-off, turned about
  HE --> ES : pass the edge
  HE --> E : arrive
  EH --> H : arrive
  ES --> S : arrive
  H --> E : place (from any state, to any waypoint)
```

Inside every `along:` state runs the gait, `walking` and `riding` (`ride` and `walk`, by the leg
it is on). A ride cannot be left half way. It tells whoever listens of each waypoint it leaves,
passes, reaches or is put at (`onWaypoint`, `city.waypoint`).

**The ward is told at every waypoint stood at** (owner, 2026-12-16): the city's serve turns each
`passed`, `arrived` and `placed` into `city.stood { ward, node }` (never `departed`, never a new
visit's `reset`); the sound's locale machine reads it, and no state reads where the body is.

```mermaid
flowchart LR
  walk["go, run, enter, knockback, jump"] --> t["Traveller: at / along"]
  t -->|"passed, arrived, placed"| wp["city.waypoint"] --> stood["city.stood { ward, node }"]
  stood --> loc["app/audio/locale.ts: ward → city bed"]
  stood -.->|"next: per-ward beds"| dir["sound director"]
```

## map

```mermaid
stateDiagram-v2
  [*] --> closed
  closed --> open : open
  open --> closed : close
```
