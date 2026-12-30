# The opening: the ride in

[Documents](../README.md) · [The opening](opening.md) · Beats: [machines/opening.md](../machines/opening.md)

```mermaid
flowchart LR
  build["train builds round you,<br/>people aboard"] --> town["to the window:<br/>town below"] --> city["city rises far off,<br/>line bends"] --> tunnel["tunnel: back<br/>into the car"] --> stop["ON-CALL"]
```

The ride in is about 35 s.

- The head is scripted (`rideGaze`/`RIDE_LOOKS` in `stands.ts`). The warp hides the first 3 s.
- **The welcome tower (owner, 2026-12-17):** `WELCOME` in `entrance.ts`, well out along the line
  (before the bend), tall, on the city's side. Its sign (`welcome-*` in `SIGNS`, `on: 'ride'`, `faces:
'oncoming'`: only while riding) reads WELCOME TO / THE PANOPTICON / a subtitle, large and level on a
  dark billboard standing 14 out from the tower on arms (`WELCOME_FACE`: wider than the tower, clear
  of its wall), with seven small lamps at its foot shining up its face (`welcomeLamps`, `Beam`s in
  `StreetSet`, only while riding). The sign faces `+u` as the left-wall signs do (`faces: 'across'`);
  a sign's `out` is behind its face, so the other way is culled and unseen. The eyes are
  drawn round toward it from 18 s, go up to its top once it shows (`WELCOME_SEEN`) and follow it
  as the train runs by (`welcomeLook`, from geometry: move the tower and the look follows).
  `rideGaze` joins its keys with a monotone cubic (`smooth`): the pace carries through each key.
- **Your hands (owner, 2026-12-10):** as they come together the head dips and the arms come up and
  turn over (`HANDS`, the `wake` arm act). Not under reduced motion.
- **The car rocks (owner, 2026-12-10):** `rockAt` (`train.ts`) throws the eyes about with speed,
  knocking over each rail joint, still once stood. The passengers sway and glance about with it
  (`passengerStances`).
- The train builds in its own frame (`trainBuiltAt`); the city builds slowly from the harbour
  (`RIDE_STAGE`), whole before the tunnel. Air and fog banks are thin only in the open (`RIDE_AIR`,
  `RIDE_BANKS`; owner, 2026-12-11: far things must be made out).
- Nothing on the city's side of the line stands as high as your eyes (tested), except by the
  tunnel mouth: `entrance.ts` (the building the line runs into, relief and setbacks, `TOWERS`
  rising to it; owner, 2026-12-08: not flat). The backdrop blocks the train comes at have backs of
  their own (`outward`, `BACK_INSETS`). All in the street's skin, so there from far off.
- The bend must stay clear of the station, tunnel and wreck (`BEND.from`), under 18°.
- **Across the water (owner, 2026-12-10: the distant city just a city):** a suspension bridge the
  ships pass under, ramping down into the town and into a far shore (a bridge goes somewhere;
  owner, 2026-12-11) with five tall towers. It is built only as the
  train comes up on it, from the town end outward (`sinceBridge`, `WATERFRONT_BUILD`) (`city/metropolis/skyline/waterfront.ts`). While the ride stages the
  city, the game's own pieces are not built (`Metropolis.ours`: our ground and ways, door
  frames, pods, lots, tendrils).
- **The circuit skyline (owner, 2026-12-11)** (`city/metropolis/build/circuits.ts`): 24-odd giant parts
  (processor, memory, capacitor, dies, coil, transistor) beyond the far shore, bigger farther
  back, outlined in light so their shapes carry through the haze. The walked wards are unchanged.
  All must be up before the tunnel (tested).
- **Ads come on as the build reaches them (owner, 2026-12-11)**, never before: a line, a flash,
  two stutters (`engine/effects/light/ignite.ts`). The city's holograms by its staged build, the town's
  as it is laid ahead (`sinceLaid`), the street's holograms and neon signs by the arrival's build.
- `approach.ts` is its own skin, drawn on `ride` and `platform` only: packed to its quay
  (`TOWN.coast`), with trees, adverts and `holograms.ts`.
- Passengers are jointed people (`engine/voxels/figures/person.ts`) held in a pose, `aboard` (carried like
  the train), none in your window or way out.
- Your bay is one pane, so no edge crosses the view. In the wreck the front car's panes dip with it and go with its glass roof; the second car's stay.
- The town is a computer: processors, memory banks, capacitors, stacked dies, a few houses, on a
  `Board` ground; behind you they grow taller toward the city.
- It is laid ahead of the train (`AHEAD`, `ahead` chunk, `LatticeSkin.setFront`): keep `lead` small
  enough to be seen building.
- The far city is raised by the train's clock (`RIDE_STAGE`, `StreetSet.staging` →
  `CityRealm.raise`), not by the arrival's build; a test keeps it unfinished when first looked at.
- `landmarks.ts` hides a clock tree, register file (x0 dark), five-stage pipeline, systolic array,
  caches, disk, gates, and "HELLO, WORLD" in ASCII lamps along the quay. Never name them on screen.
- To be made out from the train (owner, 2026-12-10), each stands on a dark bed rimmed in light,
  tipped up toward the line (`lifted`), and plots between it and the train are laid flat
  (`overlooks`). Make a piece of lit materials: unlit ones vanish into the fog. A phone's narrow
  view catches only their edges.
- The conductor: `announces` on a beat (`script.ts`) → `Story.announce` sends each once, at its
  moment, as a `conductor` call (`message`), drawn and voiced by the avatar system
  ([face](face.md)). There is no separate conductor box.
