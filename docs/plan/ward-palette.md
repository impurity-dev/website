---
status: done
priority: 1
summary: The neon green, yellow, blue and purple leaves the wards and pods; red stays, and zones read another way.
feature: features/city.md
---

# Ward palette: the neon goes

## Goal

Owner, 2026-12-12: **the neon green, yellow, blue and purple stuff needs to completely go from the
wards. I hate it.** The red stays (see [tendril-menace](tendril-menace.md)). Colour stays "beyond the
neon, in paint and light" (`docs/DESIGN.md`, 2026-12-07); signs stay shader neon on real panels.

## Spec

- Found: the pods' failure-domain colours, `zoneColour` in `engine/shaders/wgsl/pods.fragment.wgsl`
  (blue, amber, green, purple), fed by `ZONE_CODE` in `visit/city/realm/pods.ts`. Also sweep every
  other bright multi-colour glow in the wards (`towns.ts`, `*-town.ts` materials, `place.fragment.wgsl`,
  `holo`/`glass` accents); the list goes in the Review. **To confirm with the owner first:** that
  the pods are what is hated, and nothing else.
- Replace, as a single palette constant in `engine/voxels/` (no colour literals in shaders): pods
  and ward glow use warm white, dull steel and the city's rust/brick, with **red** only for fault
  and menace (cordoned, dead, the Watcher). Amber stays only for a slow machine's unease (a state,
  not a zone): the owner may veto it.
- Zones still have to read (`docs/DESIGN.md`: a ward is an availability zone, three quorums cut
  across). **Recommended:** a zone is shown by shape, not colour: each zone's pods carry its own
  rib or notch mark (`pods.ts` cells; `ZONE_CODE` stays as the mark's seed), and `look`/`ls` name
  the zone in words. Owner to choose between that, red-and-white only, or light only on your own
  zone.
- Never changes: state still shows through per-instance data (no rebuilds); cubes do not move; a
  dead pod still goes dark with the last red; nothing locks.
- `places-redesign` currently asks for "soft glow" and "green static": it is changed to this
  palette in the same change (its `needs` includes this plan).

## Tasks

- [x] Owner confirms what is hated: the neon green, yellow, blue, purple (2026-12-12). Found: pod zone colours, the green "ours" ways and paths, door tints, town lamps/tubes/tints, lattice ways/shards.
- [x] One palette module; every colour in `pods.fragment.wgsl` and the ward materials reads it;
      a test that no ward material or shader constant is outside it.
- [x] Zone marks on the pods; a test that the four zones have four distinct marks.
- [x] `look`/`ls` name the zone: moved to [ward-flow](ward-flow.md) with the owner's say, 2026-12-12; `zoneWords()` in `pods.ts` is ready for it.
- [x] Edit `places-redesign.md` for the palette; update `features/city.md`.

## Verify

- `pnpm vitest --run src/lib/visit/city src/lib/engine`, `pnpm check`.
- Captures of three wards at 1600x900 and 390x780 from `pnpm build` + `pnpm preview` (use
  `scripts/capture-wards.mjs <dir> jump:<landmark>`); delete after judging.

## Review

**What changed.** No blue, green, yellow or purple glows in the wards any more: pods, roads,
shards, doors, windows, tubes and the walkways we make are warm white, steel, rust and brick, in
one palette (`chunks/palette.wgsl`). Red stays for menace and faults; amber only for a slow
machine. Zones are told by the shape of a pod: one, two or three belts for zones a, b and c; ribs
for the west region.

**Look at:** `jump:ledger-quarter`, `jump:canals`, `jump:cache-market` in
`scripts/capture-wards.mjs`, at both sizes.

**Left on purpose:** the HUD, the wrist deck and the train's stripe (owner, 2026-12-12).
**Moved:** `look`/`ls` zone words, to ward-flow.

- [x] Sign-off (owner, 2026-12-12)
