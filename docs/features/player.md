# The player

[Documents](../README.md) · Design: [first person](../DESIGN.md#first-person-played-by-typing) ·
States: [machines/view.md](../machines/view.md) · Related: [movement](movement.md), [wrist](wrist.md)

The visitor's body, in one layer, `src/lib/player/` (`… → visit → player → app`, owner, 2026-12-19).
`WorldHost` holds one `Player` and asks it about "you"; nothing below the layer imports it.

```mermaid
flowchart TB
  Host["WorldHost (app/host)<br/>realms, warp, hud"] -->|"player.update(phase, frame)"| Player
  Player --> Camera["camera/: CameraController<br/>CameraRig + CameraMachine"]
  Player --> Head["head/: HeadLook, Parallax,<br/>gestures, cues"]
  Player --> Feet["feet/: CharacterController<br/>stance machine, rush, chase"]
  Player --> Body["body/: ViewModel, arms, legs,<br/>presence"]
  Player --> Wrist["wrist/: the deck"]
  Player -->|"city.step, city.moved, city.gave"| Bus[(events)]
  Bus --> Street["street: leaveCar, board"]
  Cues["cues: events to gestures and arm acts"] -->|"gesture, glance, act"| Player
```

## Files

| Unit        | Holds                                                                                                  |
| ----------- | ------------------------------------------------------------------------------------------------------ |
| `player.ts` | `Player`: composes the units, owns their teardown, `update(phase, frame)`, `rigTime`, `fire`           |
| `parts.ts`  | `PlayerParts`: makes the camera rig and the arms, which need the scene (a test hands in fakes)         |
| `camera/`   | `CameraController` (hosts the one camera, `ready`, `setRealm`), `CameraRig`, `CameraMachine`           |
| `head/`     | `HeadLook` (face, glance, gesture), `Parallax` (look back, lens), `HeadActor`, `CUES`, `lens.ts` (fov) |
| `feet/`     | `CharacterController` (the `stance` machine), `ARCADE_GROUND`, `chase.ts` (`Spring`)                   |
| `body/`     | `ViewModel` (`world.ts`), `ArmActor`, `LegActor`, `ArmsPresence`, the model, pose, form                |
| `wrist/`    | `WristDeck` (feed, pages), its screen and messages                                                     |

Stays in `engine/cameras` (chapters and `Realm` author with it, so it sits below): `director.ts`
(`Pose`, `Orbit`), `head.ts` (`level`, `lensFor`, `stride`, `bearing`, `LENS`), `way.ts`, and the
`GestureName` union (`gesture-name.ts`, named by `engine/messages.ts`).

## Rules

- **One camera, one owner.** `CameraController` alone touches the Babylon camera; a realm is asked
  for a pose (`Realm.rig`), never handed the camera. It exists with the player, so its machine
  runs before there is a scene; `enter` makes the rig, `exit` lets go.
- **The host's frame stays the host's.** The player's part is split in five phases (`camera`,
  `rig`, `lens`, `eyes`, `arms`) and the host runs each in its place in `SYSTEMS`
  (`frame-systems.ts`): each reads what the world did just before it (the pace, the trip, the
  realm's step), so one `update` at one place would change the order. `PlayerFrame` is what the
  host says (`wall`, `delta`, `realm`, `locked`, `hidden`).
- **The player holds no handle to the world, a trip or the arrival; it hears the bus.**
  `world.shown` (which realm, and whether it is the city: the feet, the head's `Locator` and the
  camera's look follow), `world.travelling` / `world.arrived` (a trip takes the camera and gives it
  back), `world.cinema` (the arrival takes it; `playing: false` hands it back; arms built whole
  again). It says `city.step`, `city.moved`, `city.gave` (the street answers: `leaveCar`, `board`)
  and `camera.left` (a flight or the cinematic let go: the host ends the trip, clears the arrival).
- **What a frame is** is data the host says as it runs a phase (`PlayerFrame`: `wall`, `delta`,
  `locked`, `hidden`, the wrecked `car`, the `pursuit` behind you). The feet take `FeetWorld` and
  `FeetBody`, answered inside the player; `Parallax` takes the feet and the frame's `Pursuit`.
- The machines stay `XMachine`/`XState`: `camera` is one admin mount, `camera:resting` holds
  `stance`, each foot's machine is mounted too (`Player.machines()`; the map reads it).
- `Intro` and `Warp` fly the `CameraController` (poses, lens) and say `world.cinema`, `world.travelling`, `world.arrived`; they never call the player's modes.
- **A run feels one way** (`RUN_FEEL`, `feet/character-controller.ts`): lean into each corner, the eyes lead, one settle, a small damped stride bob, a capped lens kick; a dodge is a short lift (`dodgeLift`). A sweep test holds every way to it.
- Cues (`head/cues.ts`): `HeadCues` (a `Lifecycle` the player owns) listens to bus events and tells the player (`gesture`, `glance`, `act`); the host hands the bus in as `heard`.

## Tests

`player.test.ts` (phases, `rigTime`, deck once, `fire`, modes, teardown), `camera-controller.test.ts`,
`architecture.test.ts` (nothing below imports `player`; no `world: this`; the host keeps no
camera, arms or head members of its own), each unit's own beside its code, `host.test.ts` (the
whole through the host, with the real `Player` and a fake rig and arms).

## Not built

The admin map still reads `app/admin/admin-parts.ts`
for the stand-in arm, leg and presence machines. Realm hooks into `Hud` still read the host.
