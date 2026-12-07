# Design that binds

[Documents](README.md) · [Plan](PLAN.md)

```mermaid
flowchart LR
  harbour --> edge["Edge"] --> service["Service Row"] --> cache["Cache Market"] --> ledger["Ledger Quarter"] --> canals["Canals"] --> yards["Derived Yards"]
  service -.north.- tower["Tower: control plane"]
```

## First person, played by typing

- The camera is your eyes everywhere. No hands or body.
- One lens per screen shape; the log never moves the view; no lean, zoom or orbit.
- It moves only for something typed or seen happening to you; turns before walking, never jumps.
- Typing a name turns you to it; looking at a thing offers what to type.
- A thin visor that takes no clicks.

## One living lattice

- One thin-instanced mesh per skin. No voxel text.
- Everything looks alive: light swells through each structure. Cubes never move on their own
  (rejected, 2026-12-03).
- State shows through per-instance data, never by rebuilding.
- **One city, one scene (owner, 2026-12-07):** buildings are walked into and out of as they are.
  The opening jumps only into the safehouse and out of it.
- **Doorways (owner, 2026-12-07):** a way into another world is a shader portal; every other door
  is voxels.
- **Arrival (owner, 2026-12-04):** on the road of a closed street, the world built in front of you.
- **A proper voxel city (owner, 2026-12-04):**
  - finer cubes up close, each with a chosen **material**, not noise;
  - solid, varied, cluttered, lived-in buildings with rooftops and city behind;
  - the street first, then the wards (item 1b). Text signs stay.

## The city means the system

Every moving thing comes from system state; meaningless "traffic" or "failure" is removed.

| In the city              | In the system                       |
| ------------------------ | ----------------------------------- |
| Landmass                 | Region                              |
| Ward on its own rock     | Availability zone                   |
| Pod, and its flash       | Machine, and its agent's heartbeat  |
| Ring filling round a pod | A job being made                    |
| Street, and its pulses   | A service dependency, and requests  |
| Canal                    | Partitioned log                     |
| Crown                    | Leader of a group                   |
| Lots in rising columns   | Slots of keys moving between shards |
| Bridge                   | Network link; it can be cut         |
| The central tower        | Control plane and consensus store   |

- The route runs west to east, as a request travels. The Watcher has seized the tower.
- Three zones cut across, each quorum with a member in each.
- The west region is only looked at until the Blackout.

## Sections and rewards

| Section    | Building                 | Reward, and what it does in the Blackout                                |
| ---------- | ------------------------ | ----------------------------------------------------------------------- |
| about      | The Registry             | **Objective:** set what is shed first                                   |
| skills     | The Platform Works       | **Kit:** safe forms of actions (gradual rollback, backoff with jitter)  |
| experience | The Ledger Archive       | **Lens:** metrics and traces on the city; without it, symptoms only     |
| projects   | The Derived Yards        | **Map and Replay:** dependency lines, blast radius, replay from the log |
| contact    | The Relay, at the bridge | **Line:** call for help at any time                                     |

## The journey

- Guided along a request's path first; then any order.
- A puzzle states what the world must look like, never the keys.
- The crew names what is wrong, not the command, until `hint` climbs. Wrong ways are believable
  and recoverable.
- A failed quick-time event costs signal or a step back, never access.
- **Risk:** tedious or too clever for a recruiter. Only non-engineers can tell; `cd` and `/resume`
  are the quick way.
