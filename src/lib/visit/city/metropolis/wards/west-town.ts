/**
 * The West Region in the city's voxel look (`docs/PLAN.md` 1b): a replica, seen across the
 * water and never walked. Its mirror's bay hangs on the front of a plain office tower with a few
 * houses beside it, all in coarse cubes and without neon: the Edge's shapes, quieter.
 *
 * Laid on a grid of its own (`ward-kit.ts`): `u` east, `s` along `+z`. Pure.
 */
import { rng } from '#lib/core/data/rng';
import { Frontage } from '#lib/environment';
import { box, COARSE, putter, styleOf, type Building } from '#lib/engine/voxels/facade';
import { Blocks, Material, type Block } from '#lib/engine/voxels/town';
import { bayFront, hangBays, rowOf, wardGrid } from './ward-kit';

const GRID = wardGrid('west-bank');
export const WEST_FRAME = GRID.frame;

/** Its measures, as the other wards'. */
export const WEST_BANK = {
    floor: 5.6,
    front: bayFront('west-bank'),
    hall: { s0: -27, s1: 27, depth: 42, storeys: 12 },
    row: { front: 6, s0: 33, s1: 81, depth: 24 }
} as const;

/** The tower the bay hangs on, and the houses beside it. */
export const WEST_BUILDINGS: readonly Building[] = (() => {
    const random = rng(107);
    const { hall, row } = WEST_BANK;
    const tower: Building = {
        side: 1,
        s0: hall.s0,
        s1: hall.s1,
        storeys: hall.storeys,
        depth: hall.depth,
        seed: random(),
        style: { ...styleOf(random, hall.storeys), neon: false, antenna: true }
    };
    const houses = rowOf(random, row, { low: 3, high: 6, again: 4 });
    return [tower, ...houses.map((b) => ({ ...b, style: { ...b.style, neon: false } }))];
})();

const brackets = (blocks: Blocks) => hangBays(blocks, 'west-bank', WEST_BANK.front, WEST_BANK.floor, 0.99, false);

/** Where it is looked from, were anyone there: before the houses. */
export const WEST_STAND = WEST_FRAME.at([WEST_BANK.row.front - 10, WEST_BANK.floor, 36]);

/** Every cube of the West Region, on its own grid. */
export const westBlocks = (): Block[] => {
    const { floor, front, row, hall } = WEST_BANK;
    const blocks = new Blocks({ origin: [0, floor, 0] });
    WEST_BUILDINGS.forEach((b, i) => Frontage.of(b, { floor, face: i ? row.front : front }).far(blocks));
    brackets(blocks);
    // one slab for them all to stand on
    box(putter(blocks, 0.57, floor, -8), [-9, row.front + row.depth + 3], [floor - COARSE, floor], [hall.s0, row.s1 + 3], Material.Stone, COARSE);
    return blocks.out;
};
