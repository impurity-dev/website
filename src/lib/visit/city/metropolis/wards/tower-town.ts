/**
 * The tower in the city's voxel look (`docs/PLAN.md` 1b; owner, 2026-12-07: all voxel): one
 * building, by far the tallest, stepping back as it climbs into the cloud. The control plane's
 * bays hang on its west front. Only its foot is dressed finely; above, where it is seen from far
 * below, it is coarse (`farBuilding`). It steps back below the Watcher's eye, which hangs in
 * front of it. Its deck runs from where the walk from Service Row lands (`-z`) to a low row at
 * its foot on the far side, clear of the walk and of the climb.
 *
 * Laid on a grid of its own (`ward-kit.ts`): `u` east, `s` along `+z`. Pure.
 */
import { Frontage } from '#lib/environment';
import { rng } from '#lib/core/data/rng';
import { STOREY, styleOf, type Building } from '#lib/engine/voxels/facade';
import { Blocks, type Block } from '#lib/engine/voxels/town';
import { bayFront, deck, hangBays, lampsBefore, rowOf, wardGrid } from './ward-kit';

const GRID = wardGrid('tower');
export const TOWER_FRAME = GRID.frame;

const FLOOR = 5.6;
const FRONT = bayFront('tower');

/** How far back along the approach the stand is, so that the three bays on the front fit the lens. */
const STAND_BACK = 12;

/**
 * Its measures. `tiers` are the tower from the ground up, each standing on the one below: how
 * many storeys, how far its front is set back from the bays' front, its half width and depth.
 */
export const TOWER = {
    floor: FLOOR,
    front: FRONT,
    tiers: [
        { storeys: 6, back: 0, half: 33, depth: 56 },
        { storeys: 10, back: 0, half: 33, depth: 56 },
        { storeys: 14, back: 6, half: 27, depth: 44 },
        { storeys: 13, back: 12, half: 18, depth: 30 }
    ],
    row: { front: 6, s0: 42, s1: 81, depth: 24 },
    deck: { top: 5.6, piles: -8, before: 16, s0: -56 - STAND_BACK }
} as const;

/** The tower's tiers, then the row at its foot. */
export const TOWER_BUILDINGS: readonly Building[] = (() => {
    const random = rng(103);
    const tiers = TOWER.tiers.map((t, i): Building => ({
        side: 1,
        s0: -t.half,
        s1: t.half,
        storeys: t.storeys,
        depth: t.depth,
        seed: random(),
        style: {
            ...styleOf(random, t.storeys),
            setback: undefined,
            balconies: false,
            fireEscape: false,
            bands: true,
            shop: 'shutter',
            neon: true,
            tank: false,
            dish: false,
            // only the crown carries a mast: any lower would be inside the tier above
            antenna: i === TOWER.tiers.length - 1
        }
    }));
    return [...tiers, ...rowOf(random, TOWER.row, { low: 3, high: 6, again: 4 })];
})();

/** The tiers and then the row: the foot finely, all above it coarse. */
const raise = (blocks: Blocks) => {
    let floor: number = TOWER.floor;
    TOWER.tiers.forEach((t, i) => {
        const at = { floor, face: TOWER.front + t.back };
        Frontage.of(TOWER_BUILDINGS[i], at)[i ? 'far' : 'emit'](blocks);
        floor += t.storeys * STOREY;
    });
    for (const b of TOWER_BUILDINGS.slice(TOWER.tiers.length)) Frontage.of(b, { floor: TOWER.floor, face: TOWER.row.front }).emit(blocks);
};

const brackets = (blocks: Blocks) => hangBays(blocks, 'tower', TOWER.front, TOWER.floor, 0.97);
const lamps = (blocks: Blocks) => lampsBefore(blocks, TOWER_BUILDINGS.slice(TOWER.tiers.length), TOWER.row.front, TOWER.floor);

/** Where you stand: out on the deck, looking along `+z` at the tower. */
export const TOWER_STAND = TOWER_FRAME.at([TOWER.row.front - 10, TOWER.floor, -44 - STAND_BACK]);

/** Every cube of the tower and its row, on its own grid. */
export const towerBlocks = (): Block[] => {
    const blocks = new Blocks({ origin: [0, TOWER.floor, 0] });
    raise(blocks);
    brackets(blocks);
    lamps(blocks);
    const { row, deck: d } = TOWER;
    const west = row.front - d.before;
    deck(blocks, { ...d, west, east: row.front + row.depth, s1: row.s1 }, 0.51);
    return blocks.out;
};
