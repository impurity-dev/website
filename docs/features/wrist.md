# Your arms and the wrist deck

[Documents](../README.md) · Design: [first person](../DESIGN.md#first-person-played-by-typing) ·
States: [machines/view.md](../machines/view.md#wrist-the-deck-on-your-arm-kitwristdeckts)

```mermaid
flowchart LR
  typed["lookat / lookaway, Esc, click"] -->|"wrist.look, wrist.away"| deck["WristDeck<br/>kit/wrist"]
  term["Terminal.svelte"] -->|terminal.printed| deck
  story["channel messages"] -->|"hear (in the speaker's colour)"| deck
  deck -->|wrist.changed| arms["ViewArms<br/>engine/viewmodel"]
  cues["cues.ts, ARM_DEEDS, zap"] -->|"act: fire, spray, strike, guard, reel, reach, work"| arms
  presence["ArmsPresence<br/>forming, booting, on"] --> arms
  arms -->|"matrix3d, power, emitter, shot"| screen["WristScreen + Visor"]
  deck --> screen
```

## Files

| File                           | Holds                                                             |
| ------------------------------ | ----------------------------------------------------------------- |
| `engine/viewmodel/model.ts`    | Forearm and hand of each arm as voxels; the bracer, `EMITTER`     |
| `engine/viewmodel/pose.ts`     | Own lens, rest, drift, wrist bend, held up, acts; page points     |
| `engine/viewmodel/acts.ts`     | What the arms do (`ArmActor`, a machine), sampled per arm         |
| `engine/viewmodel/form.ts`     | Build-in and boot timing, mirrored by the shaders                 |
| `engine/viewmodel/presence.ts` | The arms' machine: `unseen`, `hidden`, `forming`, `booting`, `on` |
| `engine/viewmodel/arms.ts`     | Four meshes, the walk, the lift spring, the acts per frame        |
| `engine/shaders/wgsl/arms.*`   | View-space placement, own light, the build, lamps, the shot flare |
| `app/world/cues.ts`            | Which event or deed has the arms do what (`arm`, `ARM_DEEDS`)     |
| `kit/wrist/`                   | The deck's machine, its feed, messages and screen                 |
| `kit/menu/`                    | The menu's items, shared with the `☰ menu` button                |

## Rules

- The screen is real HTML laid onto the glass (`DECK_SIZE` in `entry.ts` and the CSS must agree:
  `SCREEN` keeps a 1.4 aspect), so its text stays sharp and its controls work.
- The deck is a bracer, its glass nearly flush. Its feed is the terminal (input green, answers,
  errors red) and the channel (names in each speaker's `accent`), in the order they came; the
  terminal's own copy of a channel line is not echoed (the deck has it in colour).
- It comes up only when asked: `lookat` or a click on the glass; `lookat menu` opens the menu.
- The arms rest low in the corners, hands leading ahead, the right palm in, the left rolled so its
  deck faces up (owner, 2026-12-09). Their own narrower lens (`armsLens`) keeps them unstretched.
- `kill` and `pkill` fire from the deck: the left arm snaps up aimed at the husk on the view,
  the emitter flares, the visor's shot leaves from the emitter's point. Several in a frame sweep.
- Other acts come from `cues.ts` (events) and `ARM_DEEDS` (the opening's deeds).
- The arms are built in elbow to fingertips in the deck's green, then the deck boots: whole on the
  first showing of a visit, quick after a trip. The screen stays dark until the boot.
- The `☰ menu` button and the crew channel at the top left stay: the deck repeats them.
- The swing comes from distance walked on foot (`Walker.walked` + `avatar.walked`), so a ride, a
  jump or being put somewhere swings nothing.
- Hidden on trips, the warp in and the arrival cinematic. With no 3D world, `lookat` shows the
  screen as a panel.
- Less motion: no swing, breath, drift, trail or build; acts at `REDUCED`; the deck simply on.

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

- Legs, and the arms in leaps and falls (plan: phase 2).
