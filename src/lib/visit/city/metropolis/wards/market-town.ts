/**
 * Cache Market in the city's voxel look (`docs/PLAN.md` 1b): where hot keys are kept. Its
 * cache's bays hang on the west front of a market hall built with the street's kit where the
 * ward's spire stood; a lower hall stands to its north, a footbridge across the gap between
 * them; south of it a row of stalls with awnings on a deck over the water, lamps along their
 * fronts.
 *
 * Laid on a grid of its own: `u` east (the stack's front faces west), `s` south, carried into
 * the world by `MARKET_FRAME`. Pure.
 */
import { Frontage } from '#lib/environment';
import { rng } from '#lib/core/data/rng';
import { STOREY, styleOf, type Building } from '#lib/engine/voxels/facade';
import { Blocks, type Block } from '#lib/engine/voxels/town';
import { bayFront, deck, hangBays, lampsBefore, rowOf, wardGrid, footbridge } from './ward-kit';

const GRID = wardGrid('cache-market');
export const MARKET_FRAME = GRID.frame;

/** How far the stand is stepped back from the row's front, so all the bays fit the lens on a phone. */
const STAND_BACK = 36;

/**
 * Its measures: the floor (the feet's ground), the stack's front (the wall the bays are set
 * against, where the spire's was), how far it runs along and back, and how high; the slab to its
 * north and the row to its south; the deck they stand on.
 */
export const MARKET = {
    floor: 5.6,
    /** The stack's west front: a little behind the bays, who hang off it on brackets. */
    front: bayFront('cache-market'),
    stack: { s0: -27, s1: 27, depth: 45, storeys: 11, setback: 7 },
    slab: { s0: -66, s1: -39, depth: 30, storeys: 6 },
    row: { front: 6, s0: 44, s1: 95, depth: 24 },
    /** The deck: before the row's front (the stand is on it) and north to the slab, on piles. */
    deck: { top: 5.6, piles: -8, before: 16 + STAND_BACK, s0: -14 },
    /** The gantry across the gap between the stack and the slab: the storey it runs at. */
    gantry: 4
} as const;

/** The stack the bays hang on, the slab to its north and the sheds to its south, no two neighbours the same height. */
export const MARKET_BUILDINGS: readonly Building[] = (() => {
    const random = rng(71);
    const { stack, slab, row } = MARKET;
    const out: Building[] = [
        {
            side: 1,
            s0: stack.s0,
            s1: stack.s1,
            storeys: stack.storeys,
            depth: stack.depth,
            seed: random(),
            style: {
                ...styleOf(random, stack.storeys),
                setback: stack.setback,
                balconies: false,
                fireEscape: false,
                // shuttered: an awning would reach over the stand
                shop: 'shutter',
                neon: true,
                antenna: true,
                dish: true,
                tank: true
            }
        },
        {
            side: 1,
            s0: slab.s0,
            s1: slab.s1,
            storeys: slab.storeys,
            depth: slab.depth,
            seed: random(),
            style: {
                ...styleOf(random, slab.storeys),
                setback: undefined,
                shop: 'shutter',
                dish: true
            }
        }
    ];
    out.push(...rowOf(random, row, { low: 2, high: 4, again: 2, shop: 'glass' }));
    return out;
})();

/** Where a building's front is, by which it is. */
const frontOf = (b: Building) => (b === MARKET_BUILDINGS[0] ? MARKET.front : b === MARKET_BUILDINGS[1] ? MARKET.front + 6 : MARKET.row.front);

const brackets = (blocks: Blocks) => hangBays(blocks, 'cache-market', MARKET.front, MARKET.floor, 0.73);
const lamps = (blocks: Blocks) => lampsBefore(blocks, MARKET_BUILDINGS.slice(2), MARKET.row.front, MARKET.floor);
/** Across the gap between the slab and the stack. */
const gantry = (blocks: Blocks) =>
    footbridge(blocks, {
        u0: MARKET.front + 12,
        u1: MARKET.front + 17,
        y: MARKET.floor + MARKET.gantry * STOREY,
        s0: MARKET.slab.s1 - 0.5,
        s1: MARKET.stack.s0 + 0.5,
        floor: MARKET.floor
    });

/** Where you stand in Cache Market: on the deck before the sheds, looking north at the stack. */
export const MARKET_STAND = MARKET_FRAME.at([MARKET.row.front - 10 - STAND_BACK, MARKET.floor, 36]);

/** Every cube of Cache Market, on its own grid. */
export const marketBlocks = (): Block[] => {
    const blocks = new Blocks({ origin: [0, MARKET.floor, 0] });
    for (const b of MARKET_BUILDINGS) Frontage.of(b, { floor: MARKET.floor, face: frontOf(b) }).emit(blocks);
    brackets(blocks);
    gantry(blocks);
    lamps(blocks);
    const { row, deck: d } = MARKET;
    const west = row.front - d.before;
    deck(blocks, { ...d, west, east: row.front + row.depth, s1: row.s1 }, 0.31);
    return blocks.out;
};
