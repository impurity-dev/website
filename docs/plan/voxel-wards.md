---
status: done
summary: All ten wards of the city built in the voxel look.
feature: features/city.md
---

# The city in the new voxel look

## Goal

Every ward drawn as voxel buildings on one living lattice ([DESIGN.md](../DESIGN.md#one-living-lattice)).
The stands and views still to fix are [ward-views](ward-views.md).

## Spec

```mermaid
flowchart LR
  cubes["realm/&lt;ward&gt;-town.ts<br/>pure cubes: facade.ts, ward-kit.ts"] --> towns["list in towns.ts"] --> nav["stand and view in nav.ts"] --> prove["row in towns.test.ts,<br/>captures"]
```

- Files: `quay.ts` (Harbour), `edge-town.ts`, `service-town.ts`, `market-town.ts`,
  `ledger-town.ts`, `canal-town.ts`, `yard-town.ts`, `bridge-town.ts`, `tower-town.ts` (one stepped
  building past 420, all voxel), `west-town.ts` (coarse, only looked at).
- Every ward is drawn however far; the lattice keeps only tendrils and the country round.
- Tests: stand and view clear, doors seen whole, bays never covered, every walk and ride clear.
  Load: one long task of about 1.2 s, the rest under 0.4 s.
- Captures: `node scripts/capture-wards.mjs <outdir> [go:|pass:|type:|shot:...]`.

## Tasks

- [x] All ten wards built, with the Platform Works, Ledger Archive, Derived Yards and Relay doors.
- [x] Captures of every ward at both sizes (2026-12-07).
- [x] The owner's answers 2026-12-10: harbour, street look, outer wall, espresso bar, order of the
      wards accepted; the stand and view fixes moved to [ward-views](ward-views.md).

## Verify

- `pnpm vitest --run src/lib/visit/city/realm`, captures at both sizes.

## Review

- **Changed:** the whole city is voxel; the tower is one stepped building.
- **Look at:** each ward from its stand (the five fixes are [ward-views](ward-views.md)).
- [x] Sign-off: accepted "fine for now" by the owner 2026-12-11.
