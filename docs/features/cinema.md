# Cinematics: a move is a structured sequence

[Documents](../README.md) · Owner, 2026-12-26: "when I say cinematic, I mean a structured sequence. A slide should look like a slide:
the camera animating, the hands animating. Although this is a game we are really making more of an experience."

```mermaid
flowchart LR
  word["dodge word: jump, duck, slide"] --> player["Player.dodge"]
  player --> cinema["Cinema (CinemaMachine)<br/>player/cinema"]
  cinema -->|"eyes: lift, pitch, roll"| feet["CharacterController"]
  cinema -->|"both hands"| arms["acts.ts: vault, slide, duck"]
  player --> legs["legs: hop, slide"]
```

- **The rule:** a cinematic is a **state machine** (owner, 2026-12-26: "beats should all be state machines with proper transitions, not a different data structure").
  Each move has its own machine whose states are its beats (`BeatState`, `player/cinema/beat.ts`): a beat says where it goes next (`to`), runs its share of the move's
  seconds on the wall's clock, eases the eyes and both hands from the pose the last beat left to its own, and moves on; the move carries its pose to the next beat.
  `idle` begins the first beat on `play`; the last beat returns to `idle`; any beat may be cut off to `idle`.
- **Machines:** `SlideMachine` (plant, drop, skid, rise, settle), `VaultMachine` (crouch, launch, apex, land, settle; never rolls), `DuckMachine` (flinch, fold, pass, rise, settle)
  in `dodges.ts`; `AimMachine` in `brace.ts` (the shot as the eyes live it: brace, hold, kick, stay, recoil, settle, in the shot's own proportions, `BRACE` of it the charge);
  `MouthGlanceMachine` in `look.ts` (the look back at the mouth: flinch, stare, wrench, settle). Diagrams: `docs/machines/opening.md`.
- **`Cinema`** (`cinema.ts`) holds the machines and plays one at a time: `play(move, seconds)`, `step(dt)` gives the eyes (`lift`, `pitch`, `roll`) and, for the dodges, both hands.
  `CharacterController` reads the eyes (`dodge`, `aim`, `lookBack`); a dodge's hands go to `ViewModel.update` (`ArmsFrame.hands`) over what the arms were doing. The shot and
  the look back leave the arms to their own acts. Legs keep their stances.
- **Who starts them:** `Player.dodge` (`host.ts` `acted`, `DODGE_SECONDS` 1.3, inside the hurl's window); `Player.aim` as the shot's `charging` begins (`host.ts` `shotted`);
  `Player.lookBack` as the mouth's `lookback` begins (`host.ts` `pursued`, `MOUTH_TIMES.look`).
- **The lens** is a beat's share too (`Pose.lens`): the shot pushes it in as it charges (-0.03, -0.04), kicks it out at the fire (+0.02) and rests it. It rides `CharacterController.lens`
  into `fovFor`, under `LENS_CAP` with the rest, so it can never snap the view.
- Under reduced motion the eyes do not move (the arms play at `REDUCED`).
- **The jump is straight up (owner, 2026-12-27):** the dodge's `vault` beats move the eyes only up and down, both hands mirrored (none to one side), and the body's own move for it is `hop` (`body/legs.ts`, `acts.ts`): both legs kick in turn, a knee driven up as the other boot reaches down, low in the view as the eyes look down at the apex. (`vault` stays the legs' and arms' move over an obstacle.)
- Tests: `player/cinema/cinema.test.ts` (each machine's beats in order and its transitions, takes the seconds it is given, rest at both ends, no jumps, slide low and rolling,
  vault rising and never rolling, the shot and look back eyes-only).

## The crew above (`visit/street/crew/`)

- **VESPER** (amber, hood, left) and **ORIN** (cyan, cap, right) hover `KEEP.ahead` 16 ahead, `aside` 13, `above` 15, bobbing, in the chase from `chase1`
  to just before `cliff`. Seen first as lit figures; the visor and comms still call them unmet until `safe`.
- A **laser** is a machine too (`crew/laser.ts`, `CrewLaser`: idle, aim, fire, fade): `aim` 0.4 s faint, `fire` 0.2 s full, `fade` 0.3 s, at what is in the air at you (`Thrown.at`): VESPER from 2.2 s
  before it reaches you (her first aim wide of it, then settling), ORIN from 1.5 s. A `Beam` each, in their colours. Visual only: a hit or a miss is still yours.
- **Only what you see** (owner, 2026-12-27): a laser is drawn only if its target is within `SEEN` (0.1 rad) of the view, never at what is behind you (the thrown things come from behind).
- **They clear the way** (`CLEAR`): after `first` 1.5 s, then every 1.4 to 2.6 s (owner, 2026-12-28: the street is too busy), one of them in turn (VESPER, ORIN) takes a person of the street, in view, 12 to 80 away, with a laser: `aim`, then at the fire it
  dissolves (`FightFx.clear`, gone 90 s) and does not come back. The crowd is all turned in the chase, so it is the turned people ahead they are seen shooting (owner, 2026-12-27: none were seen before, because only unturned ones were offered, and none are left); never the pack after you or a thing thrown; not while something is in the air at you; none under reduced motion.
- They **point the way**: a helper who advises a way (`Beat.way`; the crosshair's tones) turns to it and holds a faint line in their colour from the hand down it (`crewPoints`, `POINTER`, `Crew.points`, set by `Host.offer`).
- Reduced motion: they hang still and fire nothing.

## What may be on the street (`ways/budget.ts`)

`BUDGET`: the pack `many` 7 with `near` 1 inside `PACK.crowd`; at most 2 hurls a run (a second only on a run over 6 s), one flier at a time, one mouth, one moment a leg.
`budget.test.ts` sweeps every way.

- **Mirror's Edge (owner, 2026-12-28: the jump and slide "STILL move sideways"):** no beat of any dodge rolls any more; every hand pose is a mirrored pair (`both` in `dodges.ts`; the slide's arms in `acts.ts` too); the slide takes both legs out ahead together and the jump both knees up together then both boots down ahead (`legs.ts`), so a move is only forward, up and down. The lens opens in the slide's skid and the jump's launch and apex. Tests: `cinema.test.ts` (never rolls, mirrored), `legs.test.ts` (both legs as one).
- **The jump is parkour (owner, 2026-12-28):** `VaultMachine`: a hard plant (the eyes down, both arms driven back), a spring (both arms forward and up), the apex reaching out over the thing and looking down it, and a landing that bites (eyes dropped, hands slap down in front), all mirrored. Nothing sideways.
- **The feet stay forward when the head looks round (owner, 2026-12-28):** `Player` gives the body its heading (`CharacterController.trunk`, the run's direction) and `ViewModel` turns the legs by the head's turn off it (`turnedAway`, `legs.ts`), so in a slide they swing out of the view as you look back and are there again when you look forward.
- **The hands lag the camera (owner, 2026-12-28):** the sway of a turn lasts `TRAIL` 0.3 s (held to 0.6 rad) and moves the hands more (`pose.ts`), so they trail a swing of the head and catch up.
- **The helpers' kills** are the same voxel dissolve as the deck's, orange (VESPER) and blue (ORIN); their lasers are over-bright and wide (`LASER_GAIN`, `LASER.radius`). See [opening-chase](opening-chase.md).
