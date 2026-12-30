# First person and walking

[Documents](../README.md) · Design: [first person](../DESIGN.md#first-person-played-by-typing) ·
States: [machines/view.md](../machines/view.md), [avatar](../machines/city.md#avatar-walking-the-waypoint-mesh)

## Waypoints (`kit/waypoints/`)

```mermaid
flowchart LR
  table["Table: waypoints, ways"] -->|layout| mesh["Mesh: fewest hops"] --> traveller["Traveller<br/>at: along: halted:"] -->|onWaypoint| listeners["head, sound, journey"]
```

**To move where something stands or how it is reached, edit its table, nothing else.**

| Ground        | Table                                                        |
| ------------- | ------------------------------------------------------------ |
| City          | `visit/city/metropolis/nav/nav.ts`                           |
| Street, chase | `visit/street/buildings/stands.ts` (`chase.ts` holds points) |
| Causeway      | `visit/later/shore.ts`                                       |
| Arcade        | `visit/arcade/room/room.ts`                                  |

**Nothing in the way (owner, 2026-12-07).** Each ground has a sweep test that walks every hop
with a body (knees to just over the eyes) and finds nothing solid: `street/town/clearance.test.ts`,
`arcade/clearance.test.ts`, `later/clearance.test.ts`, and the city's own in `nav.test.ts`
(helper: `test/clearance.ts`).

- The street keeps its dressing (awnings, balconies, wires, tentacles, the city behind) out of
  the room round every way (`street/town/clearance.ts`, `inWay`, a `keepOut`). What stands on the
  ground (gates, counters, people, the quarter) is kept off the ways by where they run.
- The causeway's wreckage keeps out of its walk (`inShoreWay`).
- `Blocks.keepOut` is judged at the cube's snapped centre, where it is drawn.
- A step is no clip: a cube under the knees is walked over.

The street's walker says each stand it passes (`player.passed`, bound for where it goes), and can be halted and set on again
(`Player.halt`, `resume`): the first walk's stops (`visit/street/folk/walk.ts`) are that.

`Traveller`: `go`, `stop`, `place`, `rate` (hurry, reduced motion), `walked` (steps, bob).
`player/feet/character-controller.ts` holds the opening's street, causeway and arcade travellers. The arcade's table
is carried into the street's building and joined at its door (`arcade-ground.ts`): in and out is on
foot.

## The head

The visitor's camera, head, feet and arms are one `Player` ([player](player.md)).

- No body but your arms, and legs in a move ([wrist](wrist.md)); the chase ways' moves come from
  `visit/street/ways/moves.ts`.
- **The eyes in a move** (`parkourAt`, pure): running, the next move's thing draws the eyes
  within `LOOK_AHEAD`; in it, they ride its own path over the feet's straight line (`liftIn`:
  a vault up early, a leap's arc, a drop that hangs then falls, a slide low) and look where it
  lands; landing, they dip and come up (`landingDip`). No step bob in a move.
- **Not floaty (owner, 2026-12-10: Mirror's Edge):** on a run the eyes lead along the way
  (`leadOf`, `LEAD` on: into a corner before it comes) and the head turns hard and settles fast
  (`RUNNING` gait, `stride`'s `settle`); walking turns at 3.5 rad/s; a face or glance comes round
  eased, the same as every look (below). On a run the head leans into a turn (`LEAN`, the camera's roll:
  `CameraController.setRoll`, `rolledUp`); never under reduced motion.
- **Looks ease in and out (owner, 2026-12-22):** any turn of the head that is not the visitor's own is a timed tween on a smooth curve
  (`player/head/easing.ts`: `smoother`, `LOOK_SECONDS` 0.9 s), **not a spring** (a spring wandered left and right). The story's
  `direct` goes through a `Gaze`: it tweens the turn in the **angle**, the short way, from wherever the head is (a new look starts from the
  last, no snap, never a point glided across the head, which swept the view round); a line's `face` and a `glance` (`HeadLook`) ramp on the
  same curve, a new thing letting the last go three times as fast, so the prompt comes first. Reduced motion: a moment
  (`LOOK_SECONDS_REDUCED`). New looks use these, never a set of the target. (`settle`, a spring, is only for the zoom.)
- **The visor zooms (owner, 2026-12-22):** `Player.zoomTo(0..1)` narrows the lens up to `MAX_ZOOM` (2.6x), eased the same way; the
  visor shows `ZOOM n.n×` with a bar and an arrow riding its tick ladders for pitch. The first walk zooms on each alley it holds the head to.
- Clearance lets a vault's straight line pass the thing it vaults, nothing else. One lens per screen shape (`LENS`), a fixed tip (`FRAMING`): opening the log
  moves nothing. Drag turns the head; typing or setting off faces it ahead.
- `engine/cameras/head.ts` (pure): turns first, never jumps. Places keep eyes at `EYE`, with short
  `step` words within `ROAM`.
- **Typing turns** to what the line is about (`kit/shell/facing.ts`, `Realm.regard`). In the
  chase, `cd <way>` turns to the way (`Story.facing` → `street:way:<word>` → `WAY_AIMS`).
- **Looking offers** the command of the nearest sight (`Realm.sights`, Tab takes it).
- **Actions gesture** (`player/head/gesture.ts`). Which event shows which gesture is the table
  `player/head/cues.ts`: add a row to see another.
- Flights start from `CameraController.head()`, never the tipped pose.
- `app/host/visor/Visor.svelte` (the frame; the cursor, aims, lock, shots and tags are `VisorCentre`, `VisorAims`, `VisorLock`, `VisorShots`, `VisorTags`): curved glass edge, a drifting scan line, chamfered brackets with
  rivets, side tick ladders, a hex cluster, compass, and the rail that ends in the status
  (`kit/watcher/ui/Hud.svelte`: you as a hex cameo, flush at its top right). The lower frame rides
  the terminal's height (`--dock-height`, `Interactive.svelte`); aims stay in whole-view percents.
  Takes no clicks.
- The cursor carries two partial rings (`app/host/visor/gauge.ts`, pure): your signal on its left
  (cyan, amber, red; `--` in ghost) and the time left of an open quick-time event or challenge
  on its right (`clockOf`). The terminal's own countdown and the challenge bar stay.

## The chase camera (`player/feet/chase.ts`, `player/feet/character-controller.ts`)

- **Never snapped.** `Spring` carries the lift through every move; `Ramp` limits how fast a move's
  look weight changes (>= 0.4 s); `limitedTurn` caps the head's turn (`MAX_TURN`) and how fast the
  turn builds (`TURN_ACCEL`). The look-back (`BACK_EASE` in `entry.ts`), `GLANCE_BACK`, `LANDING`
  and `RUNNING.settle` are slower for it. `character-controller.test.ts` sweeps every way for snaps.
- **Treads.** Rungs and stairs bob the eyes by `TREAD`; going down, the head tips down.
- **Nothing appears in view.** `inView` (`head.ts`) and `Pack`: one is shown only once out of
  view (or beyond `ENTER.fog`); one in your way walks in from beyond its spot.
- **Framed moments** are gestures (`FRAMED` in `gesture.ts`: `rise`, `dive`, `stare`, `first`,
  `tower`), wired in `cues.ts`; none under less motion.
- **The wrecked car** (`TrainRun.phase`, `CAR_PHASES`): you land on the roof and run along it
  (`ROOF_DWELL`), the one that follows leaps on, the roof gives way, the car judders and slides
  back faster (`JUDDER`, `SLIDE`) while the `slide` fight is on; you leap off the back end and the
  head looks back at it (`LOOK_BACK`).
- **A kill** (`service.killed`) holds the head on it for a beat (`kill` gesture), then lets go; the arrival has no gap over 3 s (`intro.test.ts`).
- **Not built:** cuts for beats (the old `told-beats-drawn` has none left to draw); a kill's pause
  in the chase fights; feet pointing the wrong way in the shutter fall (needs a look).

- **Going to a place** (`cd`, a stand): over the last 36 units the head comes round to the place's own view (`APPROACH` in `character-controller.ts`, up to 0.9 of the way, smoothstep by distance), so arriving is not a turn. Not under reduced motion, nor on a chase run.
