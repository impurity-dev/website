/**
 * Service Row in the city's voxel look (`docs/PLAN.md` 1b): where requests are routed and
 * worked. Its machines' bays (the gateways, then the platform's) hang on the west front of a
 * tall stack built with the street's kit where the ward's spire stood; a lower slab stands to
 * its north, a gantry across the gap between them; south of it a row of sheds and depots on a
 * deck over the water, lamps along their fronts. The Platform Works' door hangs out over the
 * water to the west.
 *
 * Laid on a grid of its own: `u` east (the stack's front faces west), `s` south, carried into
 * the world by `SERVICE_FRAME`. Pure.
 */
import { Frontage } from '#lib/environment';
import { rng } from '#lib/core/data/rng';
import { STOREY, styleOf, type Building } from '#lib/engine/voxels/facade';
import { Blocks, type Block } from '#lib/engine/voxels/town';
import { bayFront, deck, hangBays, lampsBefore, rowOf, wardGrid, footbridge } from './ward-kit';

const GRID = wardGrid('service-row');
export const SERVICE_FRAME = GRID.frame;

/**
 * Its measures: the floor (the feet's ground), the stack's front (the wall the bays are set
 * against, where the spire's was), how far it runs along and back, and how high; the slab to its
 * north and the row to its south; the deck they stand on.
 */
export const SERVICE = {
    floor: 5.6,
    /** The stack's west front: a little behind the bays, who hang off it on brackets. */
    front: bayFront('service-row'),
    stack: { s0: -27, s1: 27, depth: 45, storeys: 19, setback: 14 },
    slab: { s0: -66, s1: -39, depth: 30, storeys: 11 },
    row: { front: 6, s0: 44, s1: 95, depth: 24 },
    /** The deck: before the row's front (the stand is on it) and north to the slab, on piles. */
    deck: { top: 5.6, piles: -8, before: 16, s0: -14 },
    /** The gantry across the gap between the stack and the slab: the storey it runs at. */
    gantry: 7
} as const;

/** The stack the bays hang on, the slab to its north and the sheds to its south, no two neighbours the same height. */
export const SERVICE_BUILDINGS: readonly Building[] = (() => {
    const random = rng(67);
    const { stack, slab, row } = SERVICE;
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
    out.push(...rowOf(random, row, { low: 3, high: 6, again: 4, shop: 'shutter' }));
    return out;
})();

/** Where a building's front is, by which it is. */
const frontOf = (b: Building) => (b === SERVICE_BUILDINGS[0] ? SERVICE.front : b === SERVICE_BUILDINGS[1] ? SERVICE.front + 6 : SERVICE.row.front);

const brackets = (blocks: Blocks) => hangBays(blocks, 'service-row', SERVICE.front, SERVICE.floor, 0.73);
const lamps = (blocks: Blocks) => lampsBefore(blocks, SERVICE_BUILDINGS.slice(2), SERVICE.row.front, SERVICE.floor);
/** Across the gap between the slab and the stack. */
const gantry = (blocks: Blocks) =>
    footbridge(blocks, {
        u0: SERVICE.front + 12,
        u1: SERVICE.front + 17,
        y: SERVICE.floor + SERVICE.gantry * STOREY,
        s0: SERVICE.slab.s1 - 0.5,
        s1: SERVICE.stack.s0 + 0.5,
        floor: SERVICE.floor
    });

/** Where you stand in Service Row: on the deck before the sheds, looking north at the stack. */
export const SERVICE_STAND = SERVICE_FRAME.at([SERVICE.row.front - 10, SERVICE.floor, 36]);

/** Every cube of Service Row, on its own grid. */
export const serviceBlocks = (): Block[] => {
    const blocks = new Blocks({ origin: [0, SERVICE.floor, 0] });
    for (const b of SERVICE_BUILDINGS) Frontage.of(b, { floor: SERVICE.floor, face: frontOf(b) }).emit(blocks);
    brackets(blocks);
    gantry(blocks);
    lamps(blocks);
    const { row, deck: d } = SERVICE;
    const west = row.front - d.before;
    deck(blocks, { ...d, west, east: row.front + row.depth, s1: row.s1 }, 0.31);
    return blocks.out;
};
