---
status: reviewing
priority: 7
summary: Everything the Watcher grows or takes over wears one skin: fleshy and horrific, cindering, dim, with a swell and a faint electric pulse running through it.
feature: features/rendering.md
---

# The Watcher's skin

## Goal

Owner, 2026-12-13: the cinders look so much more than the vector looks that **the Watcher's shaders
should be more like them: a mix of cinders and fleshy**, "even the maw and the eye and the
watchers"; then **fleshy and horrific, even in their structures, slightly electric with a pulse
going through them, like the ocean's moving with ripples on top, and never super bright: it is
evil.**

## Spec

One chunk, `engine/shaders/wgsl/chunks/watcher-skin.wgsl`: `skinOf` (mostly flesh in patches, some
char), `charBody`, `emberOf` (embers in thin char), `veinsOf` (veins at two scales, wet sheen,
faint crackle on the crests), `swellOf` (a long crest with ripples riding on it, as the sea's),
`DIM` (the skin's light never goes above it).

| Wears it                                                               | Where                                                               |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Sacs (machine pods)                                                    | `pods.fragment.wgsl`; the leader's crown stays warm white, dimly    |
| Lattice structures and tendrils                                        | `lattice.fragment.wgsl` (kinds under 3.5, once the change has come) |
| Town tentacles, lashes, hole grasps, mouths, teeth, eyes, cinder holds | `town.fragment.wgsl`                                                |
| The tower's maw, eye and stone                                         | `monolith.fragment.wgsl`                                            |
| Drones and the face parts                                              | `watcher.fragment.wgsl`                                             |
| The great mouth's throat                                               | `throat.fragment.wgsl`                                              |

- Rules: no thin bright outlines; no cold colours; bone (teeth) and a moving slot's white are the
  only contrast kept; the calm world keeps its own look; nothing moves cube by cube.
- Not built: vertex motion of the structures (the light moves, the cubes do not).

## Tasks

- [x] The chunk and its tests (`manager.test.ts`: every shader above wears it; dim, mostly flesh,
      swell with ripples, crackle).
- [x] Pods, lattice, town (tentacles, mouths, cinders), monolith, drone face, throat.
- [x] Captured by eye: sacs, cinder holds and decks at Tower, Ledger and Edge.
- [x] Seen on screen at both sizes and tuned: great mouth teeth and throat (`beat:cliff`), the
      chasers (`beat:stare`, `beat:chase1`, `beat:chase3`), the turned street (`beat:turned`), the Edge,
      Tower plaza and summit (cinder holds, sacs).
- [x] Owner, 2026-12-13: **no yellow on the maw, more teeth, less vector, more fleshy.** The maw
      (`MAW`, drawn by the tower's `monolith` and every street mouth) now has 24, 18 and 14 teeth to
      its rings (was 16, 12, 9); its teeth are dull pinkish-grey bone in veined gum, with no outline
      glow and no warm white or ember; the tower's throat and iris are dark blood. Seen on the great
      mouth at `beat:cliff` (many pale teeth in red gum); the tower's own face still not seen (below).
- [x] The hunting drones' rings and eyes seen at both sizes (`beat:flee1`): dim char with orange
      eyes, no errors. `jump:` now takes `beat:`, `chapter:`, `section:`, `lesson:` and `blackout:`
      nodes as they are.
- [x] **Left to the owner's eye (owner, 2026-12-13):** the tower face's maw and eye (`monolith`) and the street mouths before the
      turn. The capture script can now turn the view (`drag:<dx>,<dy>`; positive `dy` looks up, and
      drags add up), and from the Tower plaza, summit and Edge, looking up and round, no face came
      into view: the rose sits at (`towerEye`: tower x - 40, y 210), on the wall's west side, straight
      over the plaza, and the Edge looks across at the tower's other buildings. Needs a stand far
      enough west on the sea side to see it whole (a new landmark, which is a design change), or the
      owner's eye; and a beat for the pre-turn mouths.

## Verify

- `pnpm vitest --run src/lib/engine/shaders`, `pnpm check`, `pnpm lint`.
- Captures at 1600x900 and 390x780 from `pnpm build` + `pnpm preview`; delete after judging.

## Review

**What changed, in plain words.** Everything the Watcher grows or takes over (sacs, structures,
tentacles, mouths and teeth, eyes, drones, the throat) wears one skin: fleshy, cindering, dim, with a
slow swell and a faint electric pulse. The maw has many more teeth in red gum, and no yellow.

**Look at:** the tower's own face (maw and eye, high on its west side, straight over the Tower
plaza) and the street mouths before the turn: I could not frame them from any stand or beat, so
this is the one thing seen by shader tests only. Everything else was captured at both sizes
(`beat:cliff`, `beat:stare`, `beat:chase1`, `beat:chase3`, `beat:turned`, `beat:flee1`, the Edge and
Tower plaza). Tests: `pnpm vitest --run src/lib/engine/shaders`.

- [ ] Sign-off
