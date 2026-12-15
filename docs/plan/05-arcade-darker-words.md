---
status: inprogress
priority: 5
summary: FOUR NINES turns darker in words and richer to look at, with a back-room kart track.
feature: features/arcade.md
---

# FOUR NINES' darker words

## Goal

Owner, 2026-12-10: the arcade's words (all of the lessons, the ticket line, the grant, the lens,
the handover, the refusals) should be **darker, toward the chase's horror.** Kept as is: which
résumé fact is on which ticket, the notices, the menus.

## Spec

- Words live in `visit/arcade/lessons.ts` (six lessons plus QUORUM's vote), `facts.ts` (ticket
  line `FOUR NINES · TICKET #n · <fact>`; facts are read from `content/`, tested), `acts.ts`
  (grant text, `[NINES-PAM] access request #11408`, refusals), `tells.ts`, `hidden.ts`, the
  attendant's hints, and the street's menus (`visit/street/menu.ts`).
- Tone: the machines are patient and the building is listening; the cabinets know you are not
  staff. Dread by understatement (a reading that is slightly wrong, a count that stops short),
  never gore, never a joke that breaks it. The Watcher is **never named** in the arcade (the
  opening names it only at the safehouse).
- **Do not change** what a line teaches (the verb, the concept), the commands, the ticket's fact
  text, or what `hidden.ts` decodes to: tests prove the decodings and that nothing says them
  plainly; rerun them.
- First person throughout; no invented résumé details; no phone, address or email.
- Hints stay readable: a hint line never goes dark enough to hide what to type.

## Tasks

- [x] List every line the arcade prints (grep `lessons.ts`, `acts.ts`, `floor.ts`, `tells.ts`);
      rewrite each. Keep a line's length within 10% so panels and the 390x780 layout hold.
- [x] Update tests that match wording only if they assert wording; prefer asserting events.
- [x] `facts.test.ts` and `hidden.test.ts` still pass unchanged.
- [x] Playing only the glowing lines still finishes all six lessons (existing test).
- [x] Update `features/arcade.md` only if mechanics changed (they should not).

## Verify

- `pnpm vitest --run src/lib/visit/arcade`, `pnpm check`.
- A walk through the arcade at 1600x900 and 390x780 to read each screen once.

## Added 2026-12-14 (owner): look, glass, and a back-room track

Owner: "more details and shaders, and dynamic lights, and glass to the arcade. I want it to look
really cool", and in the back room "a go-kart track with a distributed-engineering theme,
interactive, the glass overlooking the action". Chosen: **consensus karts**; scope: **the whole
arcade**.

### Spec

- **Look (whole room):** glass partitions and a glass-fronted back-room wall (`glass.fragment.wgsl`:
  reflection, edge tint, rain-smeared); neon dynamic lights that pulse with the cabinets and the
  jukebox track (capped light count, cheaper on mobile); a wet reflective floor; more detail on
  cabinets, counter and prizes. Colour owners as in `chunks/palette.wgsl` (ours, the world's,
  the Watcher's: no Watcher reds here). Rendering is `@babylonjs/lite`, WGSL only.
- **The track (`visit/arcade`, new part, the back room behind STAFF ONLY's glass):** five karts are
  nodes of a cluster on a lit loop seen from a glass gallery above. Pure rules in
  `track.ts` (seeded): one kart is the leader and sets the pace; laps commit only when a quorum
  (3 of 5) crosses the line; `elect` after the leader is killed picks a new one; `partition`
  splits the pack in two lanes, the minority cannot commit; `heal` rejoins; `retry` re-runs a
  lost lap. Commands arrive over the bus as a new spot `gokarts`; the world only reads state.
- States are a `core/machine.ts` machine (`steady`, `electing`, `partitioned`, `healing`), drawn in
  `docs/machines/`. Never locks content: the track is optional and never gates a lesson, ticket
  or the grant. No résumé details are invented; its plate may read the owner's distributed words
  from `content/`. The Watcher is not named.
- Sound: engines and a low hum by leader/partition, in `sounds.ts` and `kit/audio/`.

### Tasks

- [x] `track.ts` rules + machine + tests; mutations; diagram in `docs/machines/opening.md`.
- [x] Room geometry: `ROOM.back` and `ARCADE_ROOM.deep` 84, `HALL`, `LOOP`, `gokarts` spot and route,
      hall floor, glass wall with its window (`interior.ts`), street's rear blocks moved back.
      **Changed from the spec: the STAFF ONLY door stays shut**; the hall is seen through the glass.
- [x] Commands `use track kill|partition|heal|retry` (`acts.ts`, not `kill`: the shell's), words, `sounds.ts`.
- [x] World: `Karts` (`karts.ts`, `kart` shader), `Track` owned by `ArcadeSet`; tests; Storybook exhibit.
- [x] Glass (`PaneGlass.setCalm`), arcade lamps (`ROOM_LAMPS`, headlamps), wet gleam on metal in
      `town`, ceiling trusses and a lit strip to the gokarts spot; tests.
- [x] Docs: `features/arcade.md`, `rendering.md`, `sound-and-mood.md`.
- [x] (owner, 2026-12-14) Walkways: all-pairs routes found over the room's solids and rounded, heading
      blended at corners (`legs.ts`), so no jolt at pivots and no odd lines; `walkways.ts` + tests.
- [x] Clear what to look at: neon labels over each area (`NeonSigns`): HIGH SCORES, PINBALL, PHOTO,
      CHANGE, PRIZES, KARTS, STAFF ONLY on the door; looking offers the command (sights).
- [x] Glass or CRT on every screen: a calm pane over each cabinet screen, the claw's case and the
      pinballs' glass; the dead cabinet a dark tube.
- [x] The wall is a high score wall (sign, lit rows); the staff door reads STAFF ONLY.
- [x] Machines differ: cabinet styles (bezel, side art, marquee, controls, width); three pinball machines
      on the right wall (spot `pinball`, things, words).
- [x] (owner, 2026-12-14) The gallery is `gokarts`; the karts are rebuilt (body, nose, wheels, wing, lamps)
      with a driver sat in each; the view is from a deck high over a pit, the whole loop in sight, a
      glass rail, a stair down (chained off), a crowd on the infield and a referee at the line.
- [x] (owner, 2026-12-14) Available commands are published by the state machines: `Explorer.words()`,
      `StorySnapshot.words`, `availableCommands` narrow the terminal's hints and Tab; tested.
- [x] (owner, 2026-12-14) The course is massive and fast: a long closed circuit (`course.ts`) in a hall 84
      deep, 12 below the floor, karts at about 40 units a second, crowd and referee on it.
- [x] (owner, 2026-12-14) More dynamic light, fewer lit cubes: a pool of animated lamps (`lights.ts`:
      breathing, flickering pinball lamps, a sweeping searchlight, a flare at the line on each lap,
      kart headlamps) of which the 16 nearest the eyes are set; lit cubes trimmed to under a tenth.
- [x] (owner, 2026-12-14) The sea abutted the hall: the pit was 12 deep, under the sea's level; now 5
      (above it). The course is a bigger figure of eight with a bridge over the other road, a
      scoreboard over the crossing, and confetti shot (with a sound) at the line on every lap.
- [x] (owner, 2026-12-14) The sea and the fog were still in the hall: the sea's hole now covers the whole
      building (`HOLE` in `alive.ts`), and everything of the arcade's is indoors (`setIndoors`, calm
      glass, neon `indoors`): no fog, mist or banks. Racing music at the karts (`RACE_TUNE` over
      the jukebox's driving track), and the hall's lights a racing rave (`lights.ts`: strobing
      washes, six chasing beams, each its own turning hue).
- [x] (owner, 2026-12-14) Road and ground differ (dark asphalt with white edge and centre lines, a chequered
      start, rumble strips, pale ground round it); under the bridge there is the one road, not an X
      (`nearestGround`); more on the walls (`walls()`: ribs, cornice, posters, pipes and a duct, banners,
      sponsor boards, a chequered far wall, trusses, a start gantry).
- [ ] Captures at 1600x900 and 390x780 (front room, glass, gallery with a kill and a partition).

## Review

**What changed.** FOUR NINES' words are darker (lessons, the grant, the counter, the claw, the
booth, the tells, the room's descriptions, the noodle and espresso lines), with every teaching verb,
command, ticket fact and hidden decoding kept. Behind a new glass wall at the back of the arcade
there is now a lit hall with a kart loop: five karts are the nodes of a cluster, one leads, and a
lap only counts when three cross the line together. From the new `gokarts` spot, `use track kill`
pulls the leader's plug (the pack waits through an election), `partition` splits it three and two
(the two run laps that never count), `heal` rejoins them, `retry` re-runs a lap. It never gates a
ticket or the grant. The room also lights itself now: cabinet-coloured lamps, kart headlamps,
a wet gleam on the lane, a calm pane of glass over the window, ceiling trusses.

**Look at (build, then `cd gokarts` in the arcade):** the glass and the hall at both sizes; kill the
leader and watch the halo move; partition and watch two karts flicker. **Not done:** captures, and
the STAFF ONLY door is still shut (the hall is seen, not entered; owner to confirm).
