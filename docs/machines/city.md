# The city

[State machines](README.md) · `visit/city/hub/hub.ts`, `visit/city/ambush/ambush.ts`,
`kit/stealth/sweep.ts`, `visit/city/realm/avatar.ts`, `sims/topology/view.ts`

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

The machine is `Traveller` (`kit/waypoints/traveller.ts`), the same for the city, the street, the
chase, the causeway and the arcade, each on a mesh made from its own table of waypoints
(`table.ts`; the city's from its links in `visit/city/realm/nav.ts`). Its states are places on the mesh: a state for each waypoint (`at:<id>`), each hop between two (`along:<a>><b>`) and a halt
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
passes and reaches (`onWaypoint`, `city.waypoint`).

## map

```mermaid
stateDiagram-v2
  [*] --> closed
  closed --> open : open
  open --> closed : close
```
