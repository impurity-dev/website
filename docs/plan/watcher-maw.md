---
status: done
priority: 3
summary: The Watcher becomes one creature, an eye set in the great maw, drawn rougher and more vector; the street's mouths and the drones follow its look.
feature: features/watcher.md
---

# The Watcher: an eye in the maw

## Goal

Owner, 2026-12-12, after the summit review: **no longer just an eye; use our mouth monster and make
it menacing; the eye and mouth look consistent throughout; less fleshy, more vector to match the
tentacles: less refined, but still with shape.** Decided: the eye sits **inside the maw** (its
pupil in the throat); the same look on the tower creature, the street's mouths and the drones and
HUD eye; the drones are **mini versions** of the Watcher: similar in spirit, not 1:1.

## Spec

Today: the tower's eye is drawn in the `monolith` shader (`rose`, `eyeLid`, `eyeStare`, `eyeAim`;
`citadel.ts`, `towerEye()` in `spires.ts`); `kit/watcher/eye.ts` builds the host eye from voxels
(`EyePart`); the mouths are `visit/street/mouth.ts` (`MOUTHS`, `RINGS`, `GNASH`: fangs of
`Material.Tooth` in `Material.Gum`, tentacles `Material.Feeler`) over the `throat` shader
(ridged wet flesh). Two looks, both fleshy.

```mermaid
flowchart LR
  face["shared Watcher face data<br/>rings, fangs, eye, palette"] --> tower["tower creature<br/>(citadel, monolith)"]
  face --> street["street mouths<br/>(mouth.ts, throat)"]
  face --> drone["drone: mini face<br/>(flock, drone shader)"]
  face --> hud["host eye / portrait<br/>(eye.ts)"]
  mood["eyeMood: lid, stare, aim"] --> face
```

- **One face, defined once** in pure data (new `engine/voxels/maw.ts`, no game part known):
  concentric fang rings round a throat, the eye as pupil and slit iris in it, spurs and a few
  tendril roots at the lip. Each user scales it and picks which parts to draw (drone: one ring and
  the eye).
- **The creature at the tower** replaces the plain eye: the maw's rings are the old eye's rings, the
  jaws open with `stare` and shut with `lid` (`eyeMood`); menace by behaviour as in the tendrils:
  as the hunt closes the fangs brighten root to tip in light only, and the gaze tracks you.
- **Vector, not flesh:** drop the wet ridges and gum shading. Throat is dark with a few thin red
  contour lines, fangs are hard-edged cell wireframe (the `lattice` edge glow), the eye a lit
  outline and slit. Same `Material`/palette as the tendrils and [ward-palette](ward-palette.md):
  dark blood-red, a wet highlight on edges only. Less refined: coarse cells, no per-cell noise,
  but a clear silhouette (fang count, jaw line, slit pupil).
- **Consistent:** street mouths (`MOUTHS`, the great one included) get the same fang profile,
  throat and edge language; their numbers stay mirrored in `town.vertex.wgsl` and tested equal.
  Drones: body is the mini maw (an eye in a small ring of fangs), same colours.
- **Teeth in colour (owner, 2026-12-12: "I still want the details on the mouth with different colors
  for like teeth"):** the vector look keeps its detail. Teeth are not the same colour as the gum:
  gum dark with a crimson edge, teeth bone/warm-white with a rust root and an ember tip, each ring
  a step darker, from the shared palette ([ward-palette](ward-palette.md)); the tower's fangs, the
  street's mouths, the HUD eye and the drones all carry it. Today they are all crimson outlines.
- **More eyeballs (owner: on the mouths, across the city and in the fall):** the maw's eye (iris,
  slit, `MawPart.Iris`/`Slit`) as a small part: round the lip and on the tentacle tips of every
  mouth (street and city), opening on building faces and tendrils across the city and country,
  and drifting among the fall's debris and lining the throat. Each tracks you (the `gaze` and
  `eyeAim` the face already has), blinks on a slow pure clock, and none appears in `quiet` beats or
  before the street has turned (a test forbids naming the Watcher early). Counts are capped for the
  budget; the fall's eyes come with [the-fall](04-the-fall.md).
- Keep: the opening's beats and `GNASH` timing, the beams, `quiet` (no creature or tendrils in the
  opening beats), nothing ever blocks a way, no real-person or résumé detail, reduced motion keeps
  the maw still. Drones stay inside their old bounds (skyline clearance).
- Budget: no more than +10% frame time at the summit and in the street at 1600x900.
- Not built: sound for the maw; changes to the Watcher's story lines.
- **Overlaps [horrific-drones](05-horrific-drones.md):** its "eye lens" and "limbs" items become this
  face; its beams, patrol turns and death animation stay. Owner to confirm the merge; nothing in 05
  is dropped until then.

## Tasks

- [x] `engine/voxels/maw.ts`: the shared face as pure cells (rings, fangs, eye, lip spurs) with
      unit tests: one cell per slot, on the grid, silhouette symmetric, parts switchable.
- [x] Tower creature: drawn on the tower's face in `monolith.fragment.wgsl` (`opticalArray`), mirroring
      `MAW`; jaws from the eye's lid and stare (`jaw`); a test holds the mirror. Not yet seen in play.
- [x] Vector shading for the tower face (outlines on black, no flesh; test). The street's `throat` too.
- [x] Street mouths: rings and teeth from `MAW`, vector gum and teeth, black throat with contour rings; tentacles
      kept above the pavement (`FEELER_FLOOR`) and drawn from their own seed.
- [x] Drones and host eye (`flock.ts`, `eye.ts`): mini face through the `watcher` shader; the skyline test still passes.
- [x] Update `features/watcher.md`, `features/opening.md` (mouth section) and `features/city.md`.
- [x] Teeth colours: rust root, bone, ember point, each ring darker, from the ward palette, in the `monolith`,
      `town` and `watcher` shaders; tests that teeth and gum differ.
- [x] Eyes on the street's mouths: `Material.Eye` (iris and slit cubes), `EYES_OF` (5 round each lip, one on
      each tentacle tip), kept out of every way; the slit turns toward you (town vertex shader); a slow
      blink (fragment). Not yet seen in play.
- [x] Eyes across the city: `Kind.Eye` cells (`lattice.ts` `eye()`), one over each ward tendril's hooked tip and on
      40% of the country's masses and strands, looking at the city; slit turns to you, blink, burn with the
      hunt (lattice shaders). Eyes in the fall come with [the-fall](04-the-fall.md).
- [x] Captures: summit (`jump:summit:tower`) and the street's mouth (`jump:beat:chase1`, `chase2`); frame time
      read in the page (`perf:` step). Not seen: the tower's face, a drone, the mouth's eyes up close.

## Verify

- `pnpm vitest --run src/lib/engine src/lib/kit/watcher src/lib/visit/street src/lib/visit/city/realm`,
  `pnpm check`, then `pnpm format`, `pnpm lint`, `pnpm test`.
- Look at the summit, the opening's great mouth (State map → the street's mouth beat) and a drone.

## Review

- **What changed:** the Watcher is one creature now: a maw of three rings of hard-edged fangs round a dark
  throat with the eye as its pupil. The tower's face, the street's mouths, the HUD eye and the drones (small
  ones: one ring and the eye) share it, drawn as dark cells with lit edges, not flesh. Teeth are rust, bone and
  ember, the gum crimson. Eyes sit round every mouth's lip and on each tentacle tip, over the hooked tip of
  each ward tendril and on some of the country's masses and strands; their slits turn to you, they blink, and
  they burn as the hunt closes.
- **Look at:** ☰ menu → State map → `city:summit:tower` (amber iris rings in the haze below; look down), and
  `beat:chase1`, `chase2` (the mouths; eyes round their lips and tentacle tips). The tower's face needs a ward
  that sees its west side; the drones show in the city's patrols (`ghost` off, wait).
- **Not proven:** the tower's face, a drone and the mouth's eyes up close were not captured (the camera could
  not frame them). Frame time is 16.7 ms (the 60 fps cap) at the summit and in `chase1`, so there is no
  visible cost, but with no before/after trace the +10% budget is not measured.
- **Left for other plans:** eyes in the fall ([the-fall](04-the-fall.md)); the HUD portrait
  (`kit/identity/portrait.ts`) is still the old fleshy pixel art.
- [x] Sign-off (owner, 2026-12-12)
