/**
 * Derived Yards in the city's voxel look (`docs/PLAN.md` 1b): where views are rebuilt from the
 * log. The bays of the graph, search and batch hang on the west front of a works; to its `+z`
 * low sheds on a deck over the water, and to its `-z` a yard of containers under two cranes,
 * their jibs reaching west.
 *
 * Laid on a grid of its own (`ward-kit.ts`): `u` east, `s` along `+z`. Pure.
 */
import { Frontage } from '#lib/environment';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { rng } from '#lib/core/data/rng';
import { putter, styleOf, type Building } from '#lib/engine/voxels/facade';
import { Blocks, type Block } from '#lib/engine/voxels/town';
import { bayFront, container, crane, deck, hangBays, lampsBefore, rowOf, wardGrid } from './ward-kit';

const GRID = wardGrid('derived-yards');
export const YARD_FRAME = GRID.frame;

/** Its measures, as the other wards'; `yard` is where the containers stand and the cranes. */
export const YARD = {
    floor: 5.6,
    front: bayFront('derived-yards'),
    hall: { s0: -27, s1: 27, depth: 36, storeys: 11 },
    row: { front: 6, s0: 33, s1: 90, depth: 24 },
    deck: { top: 5.6, piles: -8, before: 16, s0: -14 },
    yard: { u0: 8, s0: -72, s1: -33, east: 45 },
    cranes: [
        [36, -42],
        [40, -66]
    ]
} as const;

/** The works the bays hang on, and the sheds beside it. */
export const YARD_BUILDINGS: readonly Building[] = (() => {
    const random = rng(89);
    const { hall, row } = YARD;
    const works: Building = {
        side: 1,
        s0: hall.s0,
        s1: hall.s1,
        storeys: hall.storeys,
        depth: hall.depth,
        seed: random(),
        style: {
            ...styleOf(random, hall.storeys),
            setback: undefined,
            balconies: false,
            fireEscape: false,
            shop: 'shutter',
            neon: true,
            tank: true,
            antenna: true
        }
    };
    return [works, ...rowOf(random, row, { low: 2, high: 4, again: 2, shop: 'shutter' })];
})();

const frontOf = (b: Building) => (b === YARD_BUILDINGS[0] ? YARD.front : YARD.row.front);

/** Containers in rows, one to three high, each its own colour. */
const stacks = (blocks: Blocks) => {
    const random = rng(97);
    const { floor, yard } = YARD;
    for (let u = yard.u0 + 3; u <= yard.u0 + 18; u += 4.5)
        for (let s = yard.s0 + 2; s + 6.75 <= yard.s1; s += 9) {
            const high = 1 + Math.floor(random() * 3);
            for (let k = 0; k < high; k++) container(putter(blocks, random(), floor + 9, floor), [u, floor + k * 3, s]);
        }
};

const cranes = (blocks: Blocks) => YARD.cranes.forEach(([u, s], i) => crane(blocks, [u, s], YARD.floor, 0.59 + i * 0.08));

const brackets = (blocks: Blocks) => hangBays(blocks, 'derived-yards', YARD.front, YARD.floor, 0.89);
const lamps = (blocks: Blocks) => lampsBefore(blocks, YARD_BUILDINGS.slice(1), YARD.row.front, YARD.floor);

/**
 * Where you stand: on the yard's own deck at its near corner, beside the works, so the stacks of
 * containers and the cranes' feet fill the view (from the sheds the works hid them).
 */
export const YARD_STAND = YARD_FRAME.at([-2, YARD.floor, -32]);

/** What the stand looks at: the middle of the stacks, the cranes standing over them. */
export const YARD_LOOK = YARD_FRAME.at([6, YARD.floor + 4.5, -41.5]);

/** Every cube of Derived Yards, on its own grid. */
export const yardBlocks = (): Block[] => {
    const blocks = new Blocks({ origin: [0, YARD.floor, 0] });
    for (const b of YARD_BUILDINGS) Frontage.of(b, { floor: YARD.floor, face: frontOf(b) }).emit(blocks);
    brackets(blocks);
    cranes(blocks);
    stacks(blocks);
    lamps(blocks);
    const { row, deck: d, yard } = YARD;
    const west = row.front - d.before;
    deck(blocks, { ...d, west, east: row.front + row.depth, s1: row.s1 }, 0.43);
    deck(blocks, { ...d, west: -8, east: yard.east, s0: yard.s0, s1: d.s0 - 3 }, 0.44);
    return blocks.out;
};

/** The corners of the stacks' near half: the box the stand must hold in view, wide and upright. */
export const stackCorners = (): Vec3Tuple[] => {
    const { floor, yard } = YARD;
    return [yard.u0, yard.u0 + 7.5].flatMap((u) => [floor, floor + 9].flatMap((y) => [-52, -45].map((s) => YARD_FRAME.at([u, y, s]))));
};
