# Design that binds

[Documents](README.md) · [Plan](PLAN.md)

```mermaid
flowchart LR
  harbour --> edge["Edge"] --> service["Service Row"] --> cache["Cache Market"] --> ledger["Ledger Quarter"] --> canals["Canals"] --> yards["Derived Yards"]
  service -.north.- tower["Tower: control plane"]
```

## First person, played by typing

- The camera is your eyes everywhere.
- **Arms and a wrist deck (owner, 2026-12-08):** detailed voxel arms that move as you walk, as in a
  shooter; legs only when they do something (a vault, a leap, a drop, a slide, a climb; owner,
  2026-12-09), and the arms go with them. On the left one a screen where your assistant talks to you and the menu
  also is, brought up and let down by typing. Never named after another game's.
- **They are built in (owner, 2026-12-09):** in the deck's green, not the world's cyan, then the
  deck boots. The deck is small and set into the forearm, showing the terminal and the channel
  (each speaker in their colour); it comes up only when asked. Hands rest low, leading ahead,
  palms in. The arms do what is typed: `kill` fires from the deck, and they guard, reel, reach.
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
- **The way in (owner, 2026-12-07):** by a Japanese train that is built as you come out of the warp,
  from very far off, a cinematic view out of the window: a small town, the city being built in the
  distance, a bend in the line.
- **Only the city until something stirs (owner, 2026-12-07):** no eye, drones, tendrils or country.
- **Alive and cinematic (owner, 2026-12-07):** cars on the roads, boats on the water, people on the
  train, dynamic light; glass is a real glass material, never cubes standing in for it.
- **Colour (owner, 2026-12-07):** never grey-washed; colour beyond the neon, in paint and light.
- **The calm sea (owner, 2026-12-08):** the voxel ocean, in blue, swelling gently; not smooth
  water. Boats only on water. The town on the way in is full of buildings, no bare ground.
- **Weather (owner, 2026-12-08):** dark, gloomy, overcast and rainy, after Blade Runner.
- **Fog and sound on the way in (owner, 2026-12-07):** a foggier world; the train heard running and
  screeching to its stop; the conductor speaks as a call in the avatar stack, like every voice
  (owner, 2026-12-09), with no real voice.
- **A computer for a town (owner, 2026-12-07):** the way in is structures like circuits, memory and
  computer architecture, of more varied sizes, materializing in parallel as you arrive.
- **Built as you come to it (owner, 2026-12-07):** the far city goes up during the ride, never
  found already standing; the opening look down the car is short.
- **Hints for a keen eye (owner, 2026-12-07):** computer architecture ideas hidden about the city,
  not obvious, never named.
- **Signs are real (owner, 2026-12-07):** neon drawn by a shader on panels in the world, never text
  laid over the view.
- **A proper voxel city (owner, 2026-12-04):**
    - finer cubes up close, each with a chosen **material**, not noise;
    - solid, varied, cluttered, lived-in buildings with rooftops and city behind;
    - the street first, then the wards (item 1b).

## The résumé you are inside (owner, 2026-12-09)

- **Names are the résumé's; the Watcher is only hinted (owner, 2026-12-09; names from its
  reliability work, 2026-12-10).** The arcade is
  **FOUR NINES** (99.99%+, ALWAYS OPEN), the station **ON-CALL** (オンコール). The eye is never a
  name: a ring round a dot (the arcade's logo, the conductor's cap badge), 見, "these platforms
  are monitored", `iris? uptime 11408 days`.

- Everything says **a distributed-systems expert**: FOUR NINES is a small cluster you hack, its
  tickets are the owner's facts; the noodle stall and the espresso bar stay food and drink but
  their menus, and what eating and drinking there leave you, are résumé.
- The reward is DevOps-true: a just-in-time sudo grant (`ps`, `kill`, `pkill` as root), carried
  in the power glove. Résumé words only from `content/`.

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
