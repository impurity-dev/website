# 1b ◆ The city in the new voxel look

[Plan](../PLAN.md) · Design: [One living lattice](../DESIGN.md#one-living-lattice)

**State:** 🔨 4 of 10 wards built. Started on the owner's "do next".
**Done when:** the owner accepts the street's look; captures of every ward at both sizes.

## To do

In the order a request travels (after the Edge, proposed, not decided).

- [ ] Cache Market captures.
- [ ] Ledger Quarter (**next**), with the Ledger Archive door.
- [ ] Canals.
- [ ] Derived Yards, with its door.
- [ ] Bridgehead: the Relay door and the bridge.
- [ ] The tower: stays colossal; the eye hangs on it.
- [ ] West bank: only looked at until the Blackout.
- [ ] **Owner:** [judge the looks](owner-queue.md).

## Done

- [x] Harbour (`quay.ts`): warehouses, offices, deck on piles, crane, container yard.
- [x] Edge (`edge-town.ts`): office tower, bays on brackets, offices at the stand.
- [x] Service Row (`service-town.ts`): 19-storey stack, gantry, slab, sheds; Platform Works door.
- [x] Cache Market (`market-town.ts`): market halls, footbridge, awninged stalls.

## How a ward is done

```mermaid
flowchart LR
  cubes["realm/&lt;ward&gt;.ts<br/>pure cubes, engine/voxels/facade.ts"] --> towns["list in towns.ts"] --> spires["mark town in spires.ts"] --> nav["stand and view in nav.ts"] --> prove["tests, planted bugs, captures"]
```

Tests: stand and view clear, doors seen whole, bays never covered, every walk and ride clear.
