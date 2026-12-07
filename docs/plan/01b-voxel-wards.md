# 1b ◆ The city in the new voxel look

[Plan](../PLAN.md) · Design: [One living lattice](../DESIGN.md#one-living-lattice)

**State:** 🔨 6 of 10 wards built. Started on the owner's "do next".
**Done when:** the owner accepts the street's look; captures of every ward at both sizes.

## To do

In the order a request travels (owner, 2026-12-07).

- [ ] Derived Yards (**next**), with its door.
- [ ] Bridgehead: the Relay door and the bridge.
- [ ] The tower: one colossal voxel building (owner, 2026-12-07); the eye hangs on it.
- [ ] West bank: only looked at until the Blackout.
- [ ] **Owner:** [judge the looks](owner-queue.md).

## Done

- [x] Canals (`canal-town.ts`): pumping house, wharf houses, channels and footbridges (2026-12-07).
- [x] Ledger Quarter (`ledger-town.ts`): banded archive, counting houses; Ledger Archive door (2026-12-07).
- [x] Cache Market captures; the shared ward kit and capture script (2026-12-07).
- [x] Harbour (`quay.ts`): warehouses, offices, deck on piles, crane, container yard.
- [x] Edge (`edge-town.ts`): office tower, bays on brackets, offices at the stand.
- [x] Service Row (`service-town.ts`): 19-storey stack, gantry, slab, sheds; Platform Works door.
- [x] Cache Market (`market-town.ts`): market halls, footbridge, awninged stalls.

## How a ward is done

```mermaid
flowchart LR
  cubes["realm/&lt;ward&gt;.ts<br/>pure cubes, engine/voxels/facade.ts"] --> towns["list in towns.ts"] --> spires["mark town in spires.ts"] --> nav["stand and view in nav.ts"] --> prove["tests, captures"]
```

- Shared parts are in `realm/ward-kit.ts`; a new ward is a row in `towns.test.ts`'s `SPECS`.
- Captures: `node scripts/capture-wards.mjs <outdir> [go:|look:|pass:<place>...]`.
- Tests: stand and view clear, doors seen whole, bays never covered, every walk and ride clear.
- Long tasks while loading, four wards (2026-12-07): one of 1.3 s, the rest under 0.4 s.
