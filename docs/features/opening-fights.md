# The opening: fights, the alley and the moments

[Documents](../README.md) · [The opening](opening.md) · Beats: [machines/opening.md](../machines/opening.md)

```mermaid
flowchart LR
  leg["a leg"] --> fight["fights: pounce, rush, hurl"] --> kill["you kill or dodge"] --> moment["a moment"] --> next["the next leg"]
```

- **The pit (owner, 2026-12-10):** once you are on the roofs (leg 5, `look: 'pit'`) the quarter's
  floor and everything low on it is sucked into the dark from its middle (`PIT`, `inPit`,
  shader `sucked`): yanked, wound in, tumbling. It keeps the three roofs, the shed and the steel
  stair (`KEPT`); the ledge along the arches (`LEDGE`) holds until leg 7.
  Running across, the head glances down into it on the longer roof stretches (`SIGHTS` in
  `moves.ts`: `pipe`, `ledge`, `cable`, `door`), unless a move holds the eyes more.
- **The first three fights charge in from ahead (owner, 2026-12-27):** in `chase1`–`chase3` the one that pounces or rushes sets out `CHARGE.from` 56 ahead of your feet (in the haze, the way you run) and closes on you over the fight's own clock, ending `ENCOUNTER.clear` off, never nearer; its tentacles whip harder as it comes (`Chaser.whip`, `writhe`'s reach). Later legs (roofs, stairs) keep the leap from behind. Unseen.
- **Fights (owner, 2026-12-09):** one in every leg (`FIGHTS` in `script.ts`, drafts: 1 pounce,
  2 strike, 3 ambush, 4 strike, 5 swarm, 6 pounce, 7 ambush then swarm; `fight.ts`, diagram in
  `machines/watcher-and-fight.md`). Coming, the slow of choosing breaks; in the window the word
  (`sudo kill <pid>`, `strike`, `sudo pkill husk`) is shown; missed, signal is lost (the snow
  globe spares one); `cd` evades; under reduced motion none comes.
- **One in your way (owner, 2026-12-10: killing is part of the run):** legs 2, 4 and 6
  (`BLOCKING` in `script.ts`, lines are drafts). Partway down whichever way you run, a husk stands
  at that way's spot (`BLOCKS`, `blockOf` in `moves.ts`; only on a run stretch, never the falling
  car; `swing` goes over). The world all but stops (`BLOCK_PACE`); `sudo kill <pid>` (or bare
  `kill`, `pkill`, `strike`) clears it; missed, signal is lost and you go through. It appears
  `BLOCK_LEAD` seconds early because the world takes about 0.25 s to slow. With the world stopped
  your arms keep real time (`STOPPED` in `app/host/host.ts`), or they hang mid-stride over it.
- **Danger (owner, 2026-12-10, phase 4):** the lens widens at a run and kicks through the air
  (`player/head/lens.ts`); a landing shudders (`shake`); the visor's edges pulse red as signal
  falls and flash on a hit (`danger.ts`, `Visor.svelte`); the chase music builds leg by leg
  (`driveOf` → `BandState.drive`) and drops out over the leap onto the train (`city.moved` →
  `hush`); the pack presses nearer and faster each leg (`pressed`). Under reduced motion: no
  kick, shake or pulse.
- **Later, worse:** each leg's fights are quicker (`quicknessOf`, to 85% by leg 7; the pack's leap with them); the
  picture tears more often as signal goes (`tearOf`); a heart beats under the music below 85%
  signal (`heartbeat`, the `heart` effect).
- **The alley (`chase-alley.ts`):** leg 3's shared stretch to the climb, closed in overhead, grimy at its
  walls, dark (`ALLEY_SHADE`, the `town` shader's `alleyShade`) but for one failing lamp
  (`ALLEY_LAMP`) and eyes in a doorway (`ALLEY_DOOR`); a husk waits on a ledge (`ALLEY_LEDGE`) and
  drops in behind you as you pass under (`Pack.perch`, `drop`).
- **Moments (`spectacle.ts`, owner: one a leg):** a hover car low across the street (leg 1), the stall's sign bursting
  (2), a transformer bursting (3), a drone up the canyon (4), a hover car close past the roof (5),
  the arches' lamps blowing (6), the canopy lights blowing (7); on the wall's clock;
  the head turns to each (`lookingBack`, `MOMENT_HELD`) unless a move or a pouncer holds it.
- The station: walk the platform between the gates and the train (`CONCOURSE`), and pass the
  gates between their units (`between`).
- Portal: voxel rim, shader inside (owner, 2026-12-05).
