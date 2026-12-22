# The Watcher, identity, rewards and the Blackout

[Documents](../README.md) · States: [machines/watcher-and-fight.md](../machines/watcher-and-fight.md)

## A `cd` trip

```mermaid
sequenceDiagram
  participant T as Terminal
  participant W as Watcher (kit/watcher)
  participant V as Viewport
  T->>W: travel()
  alt intercepted
    W-->>T: challenge
    T->>W: answer()
  end
  T->>V: world.travel
  V->>W: snapshot() (read only)
  Note over W,T: signal 0: re-scan, new alias, back to hub
```

**The game never locks content:** failed trips still arrive, `ghost` turns off challenges and
damage (even mid-challenge), touch devices are never challenged by a trip.

## Parts

| File                           | Holds                                                                                                                                      |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `watcher.ts`, `rules.ts`       | Pure rules and tuning; the `WATCHER` token in `store.ts`                                                                                   |
| `Hud.svelte`, `status.ts`      | Alias, state, vitals, portrait (the signal is on the cursor); `watcher.startled` (level 1 to 3) flickers its warnings and spikes the pulse |
| `eye.ts`, `eye-mood.ts`        | The eye; the hub drives its own (`hostEye`)                                                                                                |
| `engine/voxels/figures/maw.ts` | The shared face: fang rings, throat, eye; tower mirrors it                                                                                 |
| `flock.ts`, `flight.ts`        | Drones in every realm; kept over `Realm.air` (`overTops`)                                                                                  |
| `horror.ts`                    | Pure curves of what makes a drone wrong (below)                                                                                            |
| `fleet.ts`                     | Which are down (`ps`, `kill` drops a real one and provokes)                                                                                |
| `kit/stealth`                  | The eye's round (`Sweep`)                                                                                                                  |

The **face** is one thing (`maw.ts`: `MAW`, `jaw`, `fangTip`, `mawCells`): the tower draws it in
`monolith.fragment.wgsl` (numbers mirrored, tested), as outlines on black, jaws parting on a stare
and closing with the lid. The street's mouths take its rings and teeth, the HUD/host eye (`eye.ts`) is its voxels
(`buildEyeVoxels`, shader `watcher`), and each drone is a small one (one ring and the eye,
`flock.ts`, same shader; its `tint` is dim crimson on patrol, bright when it hunts). Beams stay.
The old smooth drone shader is gone.

`WatcherOverlay.svelte` ticks it, paused during scans, arrival and the opening.

**Drones are horrific** (owner, 2026-12-10; beams and patrols kept), all in `horror.ts`:

- the beam beats like a heart (`beamFlicker`, 0.45..1, faster as the hunt closes);
- the eye is drawn slowly shut and up again (`slowLid`: slit and jaws), held open once it hunts;
- six jointed limbs (`MawPart.Limb`, `limbPosition`) lie folded under the face and unfold as the
  hunt closes, all the way in a dive: the shader mirrors `LIMB.folded`, uniform `unfold`;
- on its round (`rounds`) it stands for `STOP` seconds now and then and turns to look at you; the
  line it flies is unchanged and stays over `overTops`;
- a killed one falls jerking (`twitch`, shader uniform `twitch`), not clean; `fleet` counts are
  untouched;
- close by, it whispers: `DroneFlock.nearness` -> `Hunt` -> event `drones.near` (tenths) ->
  `sound.ts` -> `Synth.setWhisper` (filtered breath, loud only beside you).

Drones never fly into anything (owner, 2026-12-07): the city's realm knows the top of whatever
stands on each patch (`engine/scene/skyline.ts`, from its towns, spires, pods, doors and the
street's cubes), and each drone, on patrol, closing in or killed and falling, is kept over it.
The last of a dive (`DIVE_FREE`) is in the air you stand in.

## Identity (`kit/identity/`)

- `verifyIdentity(alias?)` shows the one shared scan. **The capture is simulated; never use a
  real camera.**
- It makes its own sounds (`sounds.ts`), one `scan` for every trip of the line, up or down, until
  access is granted; nothing shifts as text arrives.
- The world is built behind the photo: the viewport mounts on `identity.captured` and the scan
  holds still until `world.ready` (at most `HOLD_MOST`).

## Rewards (`kit/rewards/`)

`take` in a section collects its reward (per visit). Evidence is selected from résumé content,
never written here. What each does: [DESIGN.md](../DESIGN.md#sections-and-rewards).

## The Blackout (`visit/blackout/`)

`blackout` opens it any time. Waves: cascading failure → overload → region split → poison
messages (`waves.ts`, pure `game.ts`; its own small model).

- Tempting mistakes behave as in real life and are recoverable. Hints name only available actions.
- No reward is needed to win: missing ones get joke substitutes and a friendly jibe.
- The platform is invented, never an employer's system or incident.
- Every action stays reachable at 375×667.
- New city or fight words (`app/game/game-commands.ts`) also go in the opening's `BLOCKED` or
  `HARMLESS`.

## Overrun creatures (the chase)

- **Look.** Tentacles and eyes vary per creature (`variety(seed)` in `visit/street/folk/turned.ts`:
  count, thickness, curl, pale tips, up to `EYES_MOST` extra eyes). Overrun cubes show slow
  ripples and a heartbeat in dim flesh (`town.fragment.wgsl`, `RIPPLE`), never above 3 Hz
  (`FLICKER_MOST`); the banded red and white tear is gone, `GLITCH.rate` is 3.
- **Mouths** shove the city out in a staggered wave (`BURST`), the roof buckling with it.
- **Fights:** `slide` (the wrecked car) is in `machines/watcher-and-fight.md`.
- **Not measured yet:** the frame cost of the eyes and creatures; set the caps after a timing run.
