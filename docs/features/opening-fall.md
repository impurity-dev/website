# The opening: behind the shutter, and the fall

[Documents](../README.md) · [The opening](opening.md) · Beats: [machines/opening.md](../machines/opening.md)

## Behind the shutter, and the fall (owner, 2026-12-17; `visit/street/plunge/plunge.ts`)

```mermaid
flowchart LR
  smash["cliff: something flies in<br/>and smashes the shutter"] -->|cd shutter| alley["fall 0-3 s: run the alley<br/>(breach.ts)"]
  alley --> drop["the floor ahead drops;<br/>you stop and teeter"]
  drop --> p1["part 1: land, run up,<br/>fight, leap"]
  p1 --> p2["part 2"] --> p3["part 3"] --> rift["through: the portal opens<br/>under you"]
```

- **Smash:** a flyby then a burst on the `cliff` beat (`spectacle.ts`), arriving as the shutter holds
  (`SHUTTER.hold`). The shutter's clock stops at `SHUTTER.cap` until you go in, then runs on with
  the fall's, so the building and the city beyond wait (`SHUTTER.after`, `CLIFF.at`).
- **Alley:** `breach.ts` (walls, roof, strip lights, a floor of fine cubes with a painted line,
  clear of the gate's body: `inBreach`). The shader drops the floor in two sweeps (`BREACH`): beyond
  `edge` from the far end in, then from the edge back under you at `last`. You rock on the edge
  (`plungeRoll`), then fall.
- **Three parts** (`PART`, `LEG_SECONDS`): fall `air` onto a platform that falls slower than you,
  run up it, hold its top while a `QUICK` attack comes (the word is the fight), leap for a green
  portal that sinks away (`friendlyAt`). Platforms and portals are movers (`plunge-stages.ts`), drawn by
  one swarm (`street-plunge`); each platform runs a different way (`LEG_DIRS`) so the fall stays in
  the chasm. The body moves with it (`plungeMove`: fall, climb, leap).
- **No sky** while falling (`noSky`, `Rendering.setSky`).
- Never: a part that locks you in; `skip`, `ghost`, `blackout` and `/resume` still work.
- Not built: voxels shed from the shutter, a spiral pulse in the rift, the platforms' own look
  beyond plates and edges.
- **One mouth, behind you, coming down (owner, 2026-12-28):** the street has only the mouth that pursues (`MOUTHS` no longer has the ones that broke out ahead in `chase2` and `chase3`; later legs keep theirs). It was too high over the arcade: it now comes down as it follows (`DESCENT`: `drop` 6 by `along` 50, `mouthDrop`, mirrored in `town.vertex.wgsl` `droppedBy`; its tentacles are built higher so they clear the road once down). It is `radius` 7 in few large cubes (street mouths: `size` 1.5, five tentacles `streetLong`, one mid-tentacle eye, little lip rubble, eyes finer than the gum) so teeth, lip and eyes read. It is never nearer than `ENCOUNTER.clear` to you and is let over every way (it is the gap behind you). At the turn into the alley you look back and it tears down the road through where you were (`PASS`).
- **The first fight comes from behind (owner, 2026-12-28):** `chase1`'s first pounce or rush sets out `CHARGE.behind` 34 back of you, in the street between you and the mouth (never under the arcade: not past `FIRST_FROM`, 20 short of it), attacking; `chase2`/`chase3` still charge from ahead. `Pack.pounce`/`rush` take the signed distance along your way.
- **The street mouth redone (owner, 2026-12-28: "terrible; defined teeth, match the tentacles"):** `streetJaws` in `mouth.ts`: one clean band of gum, then two rings of separate fangs (`STREET_RINGS`: 6 long and 4 short, owner 2026-12-28 "way too many teeth"; each a spike tapering to one cube of `TOOTH_CUBE` 0.75, a clear gap between every two), five tapering feelers of the same fine cubes as the people's tentacles (`FEELERS.streetThick`), the gum lit like their skin (`GUM_GAIN` 0.75). The great mouth keeps its three rings.
- **Tentacle people bend all the way along (owner, 2026-12-28: "too many rigid voxels"):** `SEGMENTS` 8 joints of `CUBES` 2 each (was 4 of 4); a `rest` bend is written for four stretches and shared by the joints in each; the wave runs down the whole length (`turned.ts`).
- **The mouth roars (owner, 2026-12-28):** `Pursuer.roars` → `city.roared` → the `roar` effect (a deep wet growl, then its teeth shutting ring by ring): first `ROAR.first` 1.2 s after it is behind you, then every `ROAR.far` 7 s down to `ROAR.near` 3.6 s as it closes; none under reduced motion or while it is hidden. Unheard here: levels are a draft.

- **Chase feel (owner, 2026-12-28):**
    - **Fewer teeth:** the street mouth has 6 + 4 (`STREET_RINGS`), the face and the great mouth 12 / 9 / 7 (`MAW.rings`, mirrored in `monolith.fragment.wgsl`, tested), so each tooth is told from the next.
    - **The red ripples out of the mouth** (`chunks/alive.wgsl` `aliveFor`, `ALIVE.mouth`): the city goes red outward from the mouth over the arcade's doors, in every direction (up the walls too), not as a sheet down the street; `aliveCrest` lays a hot rim on the front as it passes (`town.fragment.wgsl`), so the front is seen travelling. Speed and ramp are as they were (`ALIVE.speed` 12, `ramp` 3).
    - **The next fight follows the jump:** hurls on a run come late in it (`hurl.ts`: one at 0.55 to 0.7 of the run, two at 0.3 and 0.7), and the next leg's fight comes sooner (`FIGHTS`: `at` 0.6 to 1 s).
    - **The pounce stays in the view's height** (`POUNCE.high` 1.5, was 4): the shot and the head no longer look up into the sky for it. The city's lash (`LASH`) crosses low and in front, at chest to eye height, so it is seen.
    - **The helpers' kills dissolve in their colour:** `Crew.cleared(slot, who)` → `FightFx.clear(slot, who)` → a `Dissolve` of their own in `StreetParts.crewDissolve` (VESPER orange, ORIN blue), the same voxel shader as the deck's. They clear more: `CLEAR` first 1.5 s, then every 1.4 to 2.6 s, 12 to 80 away. Their lasers are drawn over-bright (`LASER_GAIN`), wider (`LASER.radius` 1.5) and longer (`fire` 0.4 s, `fade` 0.5 s).
    - **Stories:** `Tentacle people` (four forms, `whip` and `speed`) and `Mouth, gnashing` (the pursuing mouth out and close) in `visit/street/_stories/Street.exhibits.ts`; `Street: tentacles` and `Street: mouth N` (structures) stay.
    - **No 360, no glitch on a kill (owner, 2026-12-28, after `cd stall`):** `Follow` never turns the head round by more than `LOOK_MOST` 2.6 rad short of an aim (`easing.ts`): something that crosses behind you and goes on forward was followed the long way round, near a whole turn (about 280° in the test). A killed one hangs where it was hit in the world (`Lunge.frozen`, set in `Pack.stop`), not carried along as you run on, and the pack falls back by the kill over `PACK.knocked` 0.4 s, not in one frame (`Pack.push`).
- **Closed (owner, 2026-12-28): the alley and climb and the chase fixes accepted as reviewed.** Left open, not built: sound for the fliers' shots; the crew, hurls, husks and the street's clocks are still not on the encapsulated objects (plans 13 to 19 review them); the run's `pnpm verify` (e2e, repo-wide lint after the last fixes) was not run before closing, and the visual changes of both were judged by the owner, not by captures.
