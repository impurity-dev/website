# 1b ◆ The city in the new voxel look

[Plan](../PLAN.md) · Design: [One living lattice](../DESIGN.md#one-living-lattice)

**State:** 👀 all 10 wards built; not yet judged.
**Done when:** the owner accepts the street's look; captures of every ward at both sizes.

## To do

- [ ] **Owner:** [judge the looks](owner-queue.md).

## Done

- [x] Harbour (`quay.ts`): warehouses, offices, deck on piles, crane, container yard.
- [x] Edge (`edge-town.ts`): office tower, bays on brackets, offices at the stand.
- [x] Service Row (`service-town.ts`): 19-storey stack, gantry, slab, sheds; Platform Works door.
- [x] Cache Market (`market-town.ts`): market halls, footbridge, awninged stalls.
- [x] Ledger Quarter (`ledger-town.ts`): banded archive, counting houses; Ledger Archive door.
- [x] Canals (`canal-town.ts`): pumping house, wharf houses, channels and footbridges.
- [x] Derived Yards (`yard-town.ts`): works, sheds, containers under two cranes; its door.
- [x] Bridgehead (`bridge-town.ts`): relay house, masts, pylons round the live bridge; Relay door.
- [x] Tower (`tower-town.ts`): one stepped building past 420, all voxel (owner, 2026-12-07).
- [x] West bank (`west-town.ts`): coarse, no neon, only looked at.
- [x] Every ward drawn however far; the lattice keeps only tendrils and the country round.
- [x] Captures of every ward at both sizes (2026-12-07).

## How a ward is made

```mermaid
flowchart LR
  cubes["realm/&lt;ward&gt;-town.ts<br/>pure cubes: facade.ts, ward-kit.ts"] --> towns["list in towns.ts"] --> nav["stand and view in nav.ts"] --> prove["row in towns.test.ts,<br/>captures"]
```

- Captures: `node scripts/capture-wards.mjs <outdir> [go:|pass:|type:|shot:...]`.
- Tests: stand and view clear, doors seen whole, bays never covered, every walk and ride clear.
- Long tasks while loading: one of about 1.2 s, the rest under 0.4 s, with four wards or ten.
