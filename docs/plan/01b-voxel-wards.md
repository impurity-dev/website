# 1b ◆ The city in the new voxel look

[Plan](../PLAN.md) · Design: [One living lattice](../DESIGN.md#one-living-lattice)

**State:** in progress: 4 wards built, **not committed**. Started on the owner's "do next"; the
street's look is not yet explicitly accepted.

**Done when:** the owner accepts the street's look; captures of every ward at both sizes.

## How a ward is done

```mermaid
flowchart LR
  cubes["realm/&lt;ward&gt;.ts<br/>pure cubes, engine/voxels/facade.ts"] --> towns["list in towns.ts"] --> spires["mark town in spires.ts"] --> nav["stand and view in nav.ts"] --> prove["tests, planted bugs, captures"]
```

Tests: stand and view clear, doors seen whole, bays never covered, every walk and ride clear.

## Wards, in the order a request travels

The order after the Edge is proposed, not decided by the owner.

| Ward           | State                | Notes                                                                                                                                                                         |
| -------------- | -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Harbour        | Built, not committed | A quay (`quay.ts`): warehouses and offices either side, a deck on piles, a crane, a container yard, lamps and bollards; arrival looks down it to the Registry                 |
| Edge           | Built, not committed | An office tower, its bays on steel brackets, offices on a deck where the stand is (`edge-town.ts`)                                                                            |
| Service Row    | Built, not committed | A stack 19 storeys high with the bays on brackets, a slab to its north joined by a gantry, sheds on a deck to its south (`service-town.ts`); the Platform Works door          |
| Cache Market   | Built, not committed | A market hall with the cache's bays on brackets, a lower hall to its north joined by a footbridge, awninged stalls on a deck to its south (`market-town.ts`); no captures yet |
| Ledger Quarter | **Next**             | The Ledger Archive door                                                                                                                                                       |
| Canals         | Not started          |                                                                                                                                                                               |
| Derived Yards  | Not started          | The Derived Yards door                                                                                                                                                        |
| Bridgehead     | Not started          | The Relay door, and the bridge                                                                                                                                                |
| The tower      | Not started          | Must stay colossal; the eye hangs on it                                                                                                                                       |
| West bank      | Not started          | Only ever looked at (until the Blackout)                                                                                                                                      |

## For the owner to judge

- The harbour's look, before it is repeated.
- The Edge's stand: the bays fill much of the view from it, close and overhead.
