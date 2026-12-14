---
status: todo
priority: 14
summary: Each section's place matches the new look, mixing grown, corrupted and real structures, with the Watcher hunting you.
needs: [ward-views, ward-palette]
feature: features/city.md
---

# Places redesign

## Goal

Owner, 2026-12-10: the places should **match the new look; a mix of grown, corrupted and real
structures.** The sections are where you discover things, **with the Watcher hunting you, and you
fight it at the end.** (To design, then build.) This also sets up the [Blackout](blackout.md).

## Spec

- Each section is a `PlaceRealm` that **is** its directory (`visit/city/places/place-realm.ts`):
  an object per file; `focus`, `ping`, `markers`; `Record.svelte` shows the file.

| Section    | File          | Place today                                   | Direction                                  |
| ---------- | ------------- | --------------------------------------------- | ------------------------------------------ |
| about      | `about.ts`    | The Cortex                                    | grown: living tissue-like structure        |
| experience | `archive.ts`  | Flooded hall, a vault per job (**the model**) | real: archive, then corrupted by the flood |
| projects   | `projects.ts` | The Foundry                                   | real built machines, one corrupted         |
| skills     | `skills.ts`   | The Helix                                     | grown: the helix as a lattice              |
| contact    | `contact.ts`  | The Signal                                    | corrupted: broadcast gone wrong            |

- Look: the same voxel lattice as the wards (`engine/voxels`, `facade.ts`, `PlaceSkin`), with three
  materials: **grown** (organic taper, dull rust glow), **corrupted** (offset slabs, glitching columns,
  white static), **real** (clean facade kit). Each place mixes at least two; a test counts material
  kinds per place.
- Hunt: the Watcher's presence in a place is a hunt machine (a `core/machine.ts` machine, not flags):
  `quiet → sensed → hunting → cornered`, driven by events (`opening`-style bus), with the eye
  and drones from `kit/watcher` and `ambush/`. Discoveries (files) are what you do while it hunts;
  `hide` works; **nothing locks** and `skip`, `ghost`, `cd`, `/resume` always work.
- End fight: each place ends in a fight with the Watcher you can win with typed words (reuse
  `kit/stealth`'s and the chase's fight shapes; see `docs/machines/watcher-and-fight.md`); losing
  costs signal and a landmark, never the place.
- Labels clear of the crew channel, HUD and terminal; both sizes.
- **Design gate:** before building, the owner approves one place's sketch (the Archive, the model).
  A Mermaid layout and the fight's moves go in the Spec first.

## Tasks

- [ ] Sketch the Archive's redesign (layout diagram, materials, hunt machine, fight moves) and
      put it in this Spec; **owner approves** before code.
- [ ] Hunt machine in `places/` with its diagram in `docs/machines/city.md`; unit tests for every move.
- [ ] Rebuild each place's scenery to the mix above; `places.test.ts` rows (objects reachable,
      markers clear, materials counted).
- [ ] The end fight per place; tests: winnable with no rewards, loss never locks.
- [ ] Captures of each place at both sizes. Update `features/city.md`.

## Verify

- `pnpm vitest --run src/lib/visit/city`, `pnpm check`.
- Walk each place at 1600x900 and 390x780 once, hunted and not.

## Review

Filled in when the work reaches `reviewing`.
