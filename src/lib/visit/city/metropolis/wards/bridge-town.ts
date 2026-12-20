/**
 * Bridgehead in the city's voxel look (`docs/PLAN.md` 1b): the line out to the other region. The
 * relay's bays hang on the west front of a relay house crowned with masts; to its `+z` a row of
 * low houses on a deck over the water; to its east two pylons stand either side of the bridge.
 * The bridge itself is not built here: it is the live street, so that a cut still shows.
 *
 * Laid on a grid of its own (`ward-kit.ts`): `u` east, `s` along `+z`. Pure.
 */
import { Frontage } from '#lib/environment';
import { rng } from '#lib/core/data/rng';
import { box, COARSE, FINE, putter, STOREY, styleOf, type Building } from '#lib/engine/voxels/facade';
import { Blocks, Material, type Block } from '#lib/engine/voxels/town';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { bayFront, deck, hangBays, lampsBefore, rowOf, wardGrid } from './ward-kit';

const GRID = wardGrid('bridgehead');
export const BRIDGE_FRAME = GRID.frame;

/** Its measures, as the other wards'; the pylons stand `half` either side of the bridge's line. */
export const BRIDGE = {
    floor: 5.6,
    front: bayFront('bridgehead'),
    hall: { s0: -27, s1: 27, depth: 42, storeys: 10 },
    row: { front: 6, s0: 33, s1: 84, depth: 24 },
    deck: { top: 5.6, piles: -8, before: 16, s0: -14 },
    pylon: { u: 86, half: 16, top: 132, beam: 124 }
} as const;

/** The relay house the bays hang on, and the row beside it. */
export const BRIDGE_BUILDINGS: readonly Building[] = (() => {
    const random = rng(101);
    const { hall, row } = BRIDGE;
    const house: Building = {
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
            antenna: true,
            dish: true
        }
    };
    return [house, ...rowOf(random, row, { low: 2, high: 4, again: 2 })];
})();

const frontOf = (b: Building) => (b === BRIDGE_BUILDINGS[0] ? BRIDGE.front : BRIDGE.row.front);

/** Masts along the relay house's roof, each barred and lit at its tip. */
const masts = (blocks: Blocks) => {
    const { floor, front, hall } = BRIDGE;
    const roof = floor + hall.storeys * STOREY;
    const put = putter(blocks, 0.67, roof + 20, floor);
    [-18, -2, 15].forEach((s, i) => {
        const [u, high] = [front + 14 + i * 6, 14 + (i % 2) * 5];
        for (let y = roof; y < roof + high; y += FINE) put(u, y, s, Material.Metal);
        for (let y = roof + 6; y < roof + high; y += 4) for (let d = -2.25; d <= 2.25; d += FINE) put(u, y, s + d, Material.Metal);
        put(u, roof + high, s, Material.Neon);
    });
};

/** Two pylons up out of the water either side of the bridge, tied over its head, on an abutment. */
const pylons = (blocks: Blocks) => {
    const { floor, deck: d, pylon, front, hall } = BRIDGE;
    const put = putter(blocks, 0.37, pylon.top, floor);
    for (const side of [-1, 1]) {
        const s = side * (pylon.half + 1.5);
        box(put, [pylon.u, pylon.u + 3], [d.piles, pylon.top], [s - 1.5, s + 1.5], Material.Concrete, COARSE);
        put(pylon.u + 1.5, pylon.top + COARSE / 2, s, Material.Neon, COARSE);
    }
    box(put, [pylon.u, pylon.u + 3], [pylon.beam, pylon.beam + 3], [-pylon.half, pylon.half], Material.Metal, COARSE);
    box(put, [front + hall.depth, pylon.u + 3], [d.top - COARSE, d.top], [-pylon.half - 3, pylon.half + 3], Material.Stone, COARSE);
};

const brackets = (blocks: Blocks) => hangBays(blocks, 'bridgehead', BRIDGE.front, BRIDGE.floor, 0.91);
const lamps = (blocks: Blocks) => lampsBefore(blocks, BRIDGE_BUILDINGS.slice(1), BRIDGE.row.front, BRIDGE.floor);

/**
 * Where you stand: on a deck north of the relay house, so the north pylon stands in the view
 * across the water, close enough to read through the fog (from the row it was ninety paces off).
 */
export const BRIDGE_STAND = BRIDGE_FRAME.at([62, BRIDGE.floor, -46]);

/** What the stand looks at: the north pylon's shaft, a little above its foot. */
export const BRIDGE_LOOK = BRIDGE_FRAME.at([BRIDGE.pylon.u - 6, BRIDGE.floor + 16, -(BRIDGE.pylon.half + 1.5)]);

/** The north pylon's lower part and abutment, the corners of the box the stand must hold in view. */
export const pylonCorners = (): Vec3Tuple[] => {
    const { pylon, floor } = BRIDGE;
    const s = -(pylon.half + 1.5);
    return [pylon.u, pylon.u + 3].flatMap((u) => [floor, floor + 28].flatMap((y) => [s - 1.5, s + 1.5].map((z) => BRIDGE_FRAME.at([u, y, z]))));
};

/** Every cube of Bridgehead, on its own grid. */
export const bridgeBlocks = (): Block[] => {
    const blocks = new Blocks({ origin: [0, BRIDGE.floor, 0] });
    for (const b of BRIDGE_BUILDINGS) Frontage.of(b, { floor: BRIDGE.floor, face: frontOf(b) }).emit(blocks);
    brackets(blocks);
    masts(blocks);
    pylons(blocks);
    lamps(blocks);
    const { row, deck: d } = BRIDGE;
    const west = row.front - d.before;
    deck(blocks, { ...d, west, east: row.front + row.depth, s1: row.s1 }, 0.47);
    // out north of the relay house, where you stand to see the pylon
    deck(blocks, { ...d, west: 56, east: 70, s0: -58, s1: -40 }, 0.48);
    return blocks.out;
};
