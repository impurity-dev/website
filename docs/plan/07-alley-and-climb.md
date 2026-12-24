---
status: todo
priority: 07
summary: Make the chase alley darker, wider and richer, climb a fire-escape ladder then stairs to the roof, and keep everything still until the second roof.
needs: [mouth-pursuit]
feature: features/opening.md
---

# The alley and the climb

## Goal

Owner, 2026-12-21: this scene needs work. More detail, darker, a little wider, and no moving voxels and no mouth while you go up. Part of the split of the former plan 03 (owner, 2026-12-21: "draft the first pass on 03, feel free to segment the plan further"). Nothing was dropped; the sibling plans are listed in `docs/PLAN.md`.

## The graph

```mermaid
flowchart TD
  IN["ALLEY-IN<br/>RUN-3 comes into the alley, the mouth lost behind"] --> DARK["ALLEY-DARK<br/>darker, one failing lamp, doorway eyes"]
  DARK --> FOOT["ALLEY-FOOT<br/>the canyon at the climb's foot"]
  FOOT --> X3{"X3-SPLIT"} --> X4{"X4-CLIMB<br/>cd escape"}
  X4 --> LADDER["CLIMB-LADDER<br/>up the fire escape's ladder to the first landing"]
  LADDER --> STAIRS["CLIMB-STAIRS<br/>up the stair flights, landing by landing"]
  STAIRS --> TOP["CLIMB-ROOF<br/>over the edge onto the first roof"]
  TOP --> R1["ROOF1-QUIET<br/>still, nothing moves"]
  R1 --> GAP["ROOF-GAP<br/>cd gap: the unit, the leap"]
  GAP --> R2["ROOF2-WAKE<br/>second roof: the mouth is back, voxels begin to move"]
```

## What each node is

| ID             | What happens                                                                                                                                                                                                                                                                                                                                                                                              |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ALLEY-IN`     | The run turns into the alley. The mouth is behind the buildings: `MOUTH-hidden`. No heave, no bursting mouth, no tendrils at the walls here.                                                                                                                                                                                                                                                              |
| `ALLEY-DARK`   | Darker than today (`ALLEY_SHADE.dark` lowered, the shader's mirror too), richer: more bins, bags, pipes, wires, signs, steam, wet paving, posters, a shuttered door, graffiti, stacked crates, a puddle with light in it. Lit by the one failing lamp and the eyes in the doorway. Wider: today it is about 3.5 cubes between its walls (`ROOFS.edge.s1` 42.5 to `climbed.s0` 46); it becomes at least 8. |
| `ALLEY-FOOT`   | The canyon at the foot of the climb. Still, no moving voxels.                                                                                                                                                                                                                                                                                                                                             |
| `CLIMB-LADDER` | `cd escape` (the way chosen at `X4`): the fire escape's **ladder** from the ground to its first landing (a `climb` move, rungs bob the eyes by `TREAD`).                                                                                                                                                                                                                                                  |
| `CLIMB-STAIRS` | The **stairs**: flights from landing to landing up the face (`ESCAPE`, `LANES`), a storey a flight. Not a ladder from the top landing as today.                                                                                                                                                                                                                                                           |
| `CLIMB-ROOF`   | The top stair's last flight goes **to the roof**: stepping onto the first roof, the quarter opening out ahead.                                                                                                                                                                                                                                                                                            |
| `ROOF1-QUIET`  | The first roof is still: the quarter's floor is not sucked, no mouth, nothing wound in (`PIT` does not begin). The run goes on to the gap.                                                                                                                                                                                                                                                                |
| `ROOF-GAP`     | `cd gap`: onto the unit, the leap over the gap.                                                                                                                                                                                                                                                                                                                                                           |
| `ROOF2-WAKE`   | Landing on the second roof (`ROOFS.next`): the mouth is back and the voxels start to move because of it: the `PIT` begins, `sucked` begins, the mouth bursts and shoves the city out.                                                                                                                                                                                                                     |

## Spec

- **The alley and the climb** (owner, 2026-12-21): the numbers above, tested. The alley is made darker and
  wider (`ALLEY.wide` at least 8; the walls move, and with them `ROOFS`, `ESCAPE`, `PIPE`, the
  ways, the pit's `KEPT`, the shed, the lamp and the ledge, each of which has a test), with more
  cubes of detail kept to the walls and clear of the way (`ALLEY.clear`). The `escape` way becomes ladder, then stairs,
  then the roof (`street-chase.ts` `escape`, `moves.ts` `PARKOUR.escape`, `buildings/roofs.ts`
  `ESCAPE`, the stair built as cubes). Until the second roof nothing in the street moves because of
  the mouth: the mouths' bursts (`BURST`), the heave, the pit (`PIT`, `sucked`) and the wire/duck
  tentacles are off in `RUN-3`, `RUN-4` and `ROOF1`, and on from landing on `ROOFS.next` (a story
  fact, `roof2`, from the walker's mark). A glance down in `SIGHTS` that looks at the pit is moved
  to the second roof. The people, the husks and the lamp still move. Reduced motion is unchanged.

- Never changes: content is never locked (`skip`, `ghost`, `blackout`, `/resume`, the prompt); no
  clocks under reduced motion; a missed word never ends the visit; first person; no new résumé claims.

## Built on plan 04 (visor, lock, camera)

Plan 04 is finished (owner, 2026-12-23); what it built is in `docs/features/visor.md`, `docs/features/opening.md` and
`docs/machines/watcher-and-fight.md`. Use these pieces, don't rebuild them:

- **The perched husk is scanned and locked** like any one coming at you alone (`alert.tracked` with its pid, `FrameSystems.trackIncoming`) when it drops behind you; `kill` turns the lock into the attack.
- **A glance down at the pit** (`SIGHTS`) goes through `Follow`: looking steeply down, the head keeps its turn (the steep rule), so the pit never spins the view.
- On the climb and the roofs the run's lean rolls the view: the visor already projects with the roll (`View.roll`), so locks and crosshairs stay on what they mark.

## Tasks

- [ ] **The alley.** Widen and darken it, with more detail (`buildings/chase-alley.ts`, `ALLEY_SHADE` and its mirror in `town.vertex/fragment.wgsl`); tests: width at least 8, the lamp and the eyes still on, every way's clearance, nothing low within `ALLEY.clear` of the way, cube count of each piece.
- [ ] **Ladder, stairs, roof.** Rebuild `escape` as a ladder then stairs to the roof (`roofs.ts`, `street-chase.ts`, `moves.ts`); tests: `walker.test.ts` snap sweep, clearance, the moves' time, the stair rises a storey a flight.
- [ ] **Quiet until the second roof.** `roof2` fact and gates for the mouth bursts, heave, the pit and tentacles (`street-set.ts`, `alive.ts`, `spectacle.ts`, `mouth.ts`); tests: nothing moves in the alley, the climb and the first roof; it all begins on the second roof; the pit's glances (`SIGHTS`) move there.
- [ ] **Reduced motion.** Unchanged; a test that it still is.
- [ ] **Docs.** `features/opening.md` updated.

## Verify

- `pnpm vitest --run src/lib/visit`, `pnpm check`, `pnpm lint`, `pnpm depcruise`, then `pnpm verify`.
- Captures at 1600x900 and 390x780: the alley, the stairs, the second roof.

## Review

Empty until the plan is `reviewing`.
