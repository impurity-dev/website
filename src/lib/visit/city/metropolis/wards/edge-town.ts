/**
 * The Edge in the city's voxel look (`docs/PLAN.md` 1b): where clients come in. Its machines'
 * bays (ingress, then the registry) hang on the west front of a tall office tower, built with
 * the street's kit where the ward's spire stood; south of it a row of offices and hostels on a
 * deck over the water, lamps along their fronts. North of the tower stays open: the ride up to
 * Service Row climbs that way, and the Registry's door hangs out over the water to the west.
 *
 * Laid on a grid of its own: `u` east (the tower's front faces west, to the harbour), `s` south,
 * carried into the world by `EDGE_FRAME`. Pure.
 */
import { Frontage } from '#lib/environment';
import { rng } from '#lib/core/data/rng';
import { styleOf, type Building } from '#lib/engine/voxels/facade';
import { Blocks, type Block } from '#lib/engine/voxels/town';
import { bayFront, deck, hangBays, lampsBefore, rowOf, wardGrid } from './ward-kit';

const GRID = wardGrid('edge');
export const EDGE_FRAME = GRID.frame;

/** How far the stand is stepped back from the row's front, so all the bays fit the lens on a phone. */
const STAND_BACK = 40;

/**
 * Its measures: the floor (the feet's ground), the tower's front (the wall the bays are set
 * against, where the spire's was), how far it runs north to south and back, and how high; the
 * south row's front and run.
 */
export const EDGE = {
    floor: 5.6,
    /**
     * The tower's west front: a little behind the bays (whose backs are `BAY.size / 2` in from
     * their centres), who hang off it on brackets; far enough back that the stand before them
     * and the causeway's last tiles keep clear of it.
     */
    front: bayFront('edge'),
    tower: { s0: -27, s1: 27, depth: 45, storeys: 15, setback: 11 },
    row: { front: 6, s0: 33, s1: 84, depth: 24 },
    /** The deck: before the row's front (the stand is on it) and north to the rock, on piles. */
    deck: { top: 5.6, piles: -8, before: 16 + STAND_BACK, s0: -14 }
} as const;

/** The tower the bays hang on, and the row to its south, no two neighbours the same height. */
export const EDGE_BUILDINGS: readonly Building[] = (() => {
    const random = rng(53);
    const { tower, row } = EDGE;
    const out: Building[] = [
        {
            side: 1,
            s0: tower.s0,
            s1: tower.s1,
            storeys: tower.storeys,
            depth: tower.depth,
            seed: random(),
            style: {
                ...styleOf(random, tower.storeys),
                setback: tower.setback,
                balconies: false,
                fireEscape: false,
                // shuttered: an awning would reach over the stand
                shop: 'shutter',
                neon: true,
                antenna: true,
                tank: true
            }
        }
    ];
    out.push(...rowOf(random, row, { low: 4, high: 8, again: 5 }));
    return out;
})();

/** Where a building's front is, by which it is. */
const frontOf = (b: Building) => (b === EDGE_BUILDINGS[0] ? EDGE.front : EDGE.row.front);

const brackets = (blocks: Blocks) => hangBays(blocks, 'edge', EDGE.front, EDGE.floor, 0.71);
const lamps = (blocks: Blocks) => lampsBefore(blocks, EDGE_BUILDINGS.slice(1), EDGE.row.front, EDGE.floor);

/** Where you stand at the Edge: on the deck before the south row, looking north at the tower. */
export const EDGE_STAND = EDGE_FRAME.at([EDGE.row.front - 10 - STAND_BACK, EDGE.floor, 36]);

/** Every cube of the Edge, on its own grid. */
export const edgeBlocks = (): Block[] => {
    const blocks = new Blocks({ origin: [0, EDGE.floor, 0] });
    for (const b of EDGE_BUILDINGS) Frontage.of(b, { floor: EDGE.floor, face: frontOf(b) }).emit(blocks);
    brackets(blocks);
    lamps(blocks);
    const { row, deck: d } = EDGE;
    const west = row.front - d.before;
    deck(blocks, { ...d, west, east: row.front + row.depth, s1: row.s1 }, 0.29);
    return blocks.out;
};
