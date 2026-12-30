# Your body and the wrist deck

[Documents](../README.md) · Design: [first person](../DESIGN.md#first-person-played-by-typing) ·
States: [machines/view.md](../machines/view.md#wrist-the-deck-on-your-arm-kitwristdeckts)

```mermaid
flowchart LR
  typed["lookat / lookaway, Esc, click"] -->|"wrist.look, wrist.away"| deck["WristDeck<br/>player/wrist"]
  term["Terminal.svelte"] -->|terminal.printed| deck
  story["channel messages"] -->|"hear (in the speaker's colour)"| deck
  deck -->|wrist.changed| arms["ViewBody<br/>player/body"]
  cues["cues.ts, ARM_DEEDS, zap"] -->|"act: fire, spray, strike, guard, reel, reach, work"| arms
  presence["ArmsPresence<br/>forming, booting, on"] --> arms
  walker["Walker: a move begins<br/>(PARKOUR, visit/street/ways/moves.ts)"] -->|"move + its seconds: vault, leap, drop, swing, fall"| legs["LegActor"] -->|"began: the arms' act"| arms
  arms -->|"matrix3d, power, emitter, shot"| screen["WristScreen + Visor"]
  deck --> screen
```

## Files

| File                         | Holds                                                             |
| ---------------------------- | ----------------------------------------------------------------- |
| `player/body/model.ts`       | Forearm, hand, thigh, shin, boot as voxels; the bracer, `EMITTER` |
| `player/body/pose.ts`        | Own lens, rest, drift, wrist bend, held up, acts; page points     |
| `player/body/acts.ts`        | What the arms do (`ArmActor`, a machine), sampled per arm         |
| `player/body/legs.ts`        | Leg stances, the two-bone knee, `LegActor` (a machine), `legSeen` |
| `player/body/form.ts`        | Build-in and boot timing, mirrored by the shaders                 |
| `player/body/presence.ts`    | The arms' machine: `unseen`, `hidden`, `forming`, `booting`, `on` |
| `player/body/body.ts`        | Arm and leg meshes, the walk, the lift spring, acts and moves     |
| `visit/street/ways/moves.ts` | `PARKOUR` (moves placed by hand), their time, the eyes' path      |
| `engine/shaders/wgsl/arms.*` | View-space placement, own light, the build, lamps, the shot flare |
| `player/head/cues.ts`        | Which event or deed has the arms do what (`arm`, `ARM_DEEDS`)     |
| `player/wrist/`              | The deck's machine, its feed, messages and screen                 |
| `kit/menu/`                  | The menu's items, shared with the `☰ menu` button                |

## Rules

- The screen is real HTML laid onto the glass (`DECK_SIZE` in `player/player.ts` and the CSS must agree:
  `SCREEN` keeps a 1.4 aspect), so its text stays sharp and its controls work.
- The deck is a bracer, its glass nearly flush. Its feed is the terminal (input green, answers,
  errors red) and the channel (names in each speaker's `accent`), in the order they came; the
  terminal's own copy of a channel line is not echoed (the deck has it in colour).
- It comes up only when asked: `lookat` or a click on the glass; `lookat menu` opens the menu.
- The arms rest low in the corners, hands leading ahead, the right palm in, the left rolled so its
  deck faces up (owner, 2026-12-09). Their own narrower lens (`armsLens`) keeps them unstretched.
- A kill is a shot (`ShotMachine`, `docs/features/opening-chase.md`): both arms `charge` (pull back and in,
  tremble, then hold), `recoil` as it fires (thrust out at the target, the emitter flares, the lens dips
  by at most `RECOIL_DIP.most`), then the deck arm `recharge`s. Several in a frame sweep (`spray`).
  `strike` is the right arm's punch (`strike`, begun by the `wind` deed).
- Other acts come from `cues.ts` (events) and `ARM_DEEDS` (the opening's deeds).
- The arms are built in elbow to fingertips in the deck's green, then the deck boots: whole on the
  first showing of a visit, quick after a trip. The screen stays dark until the boot.
- The `☰ menu` button and the crew channel at the top left stay: the deck repeats them.
- The swing comes from distance walked on foot (`CharacterController.walked` + `avatar.walked`), so a ride, a
  jump or being put somewhere swings nothing.
- Hidden on trips, the warp in and the arrival cinematic. With no 3D world, `lookat` shows the
  screen as a panel.
- Less motion: no swing, breath, drift, trail or build; acts at `REDUCED`; no leg moves; the
  deck simply on.
- **Moves** are placed by hand in `PARKOUR`, each over a thing seen ahead (`over`): a ticket
  gate, the fence, the car's nose, the wire over the stall. Never guessed from how a way rises:
  a stair is run (owner, 2026-12-10). A move starts right in front of its thing.
- **A move takes its own `seconds`:** the feet slow to it (`stretchRates`, stepped in slices so
  the slowing starts where the move does), and the legs and arms are played to fit, so all go
  over the thing together. `runSeconds` counts it, so the story and the feet agree.
- The walker tells a move once, with its time. A move waits until the one under way is
  `LEG_HOLD` (40%) in; the latest asked for goes next; `fall` cuts in at once. The arms start
  their act when the legs start, unless doing something typed.
- `swing` (owner, 2026-12-10): the right hand up on the ring, the left out, legs out ahead
  through the arc.
- The legs are drawn only while a move is seen (`legShown`): never standing. Falling, the boots are
  out ahead and low in the view, kicking (`tumbling` stance), with the arms flung out `aloft`.

## Gotchas

- The arms are drawn in view space into the nearest sliver of a **reversed** depth buffer
  (1 is nearest), so no wall cuts them.
- The left arm is the right mirrored in its data, never in its matrix (that would flip the faces).
- They sit low: an open log covers them, and opening it moves nothing.
- How far along the arm a voxel is rides in its matrix's free corner (`world0.w`), not an attribute.
- `comeIn` is in the `come-in` chunk, shared with the world's build; `build` needs uniforms the
  arms don't have.
- An aimed act's target is a point on the page turned into a direction with the arms' own lens,
  so the arm points through the spot the world shows the husk at.

## Not built

- Fights in the chase legs (plan: phase 3); a gloomier alley (phase 4).
