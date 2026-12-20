/**
 * The harbour in the city's voxel look (`docs/PLAN.md` 1b, the harbour first): a working quay
 * of warehouses and offices either side of the way in, built with the street's kit
 * (`engine/voxels/facade.ts`) on a deck on piles over the water, with a crane over the water,
 * a yard of containers, lamps along the fronts and bollards at the quay's edge. The way you
 * arrive by (the causeway) and the way on to the Edge (`nav`) run down the middle, clear.
 *
 * Laid on a grid of its own: `u` across the way (north is `+u`), `s` along it (east), carried
 * into the world by `QUAY_FRAME`. Pure.
 */
import { Frontage } from '#lib/environment';
import { rng } from '#lib/core/data/rng';
import { box, COARSE, FINE, putter, styleOf, type Building, type Put } from '#lib/engine/voxels/facade';
import { Blocks, Material, packBlocks, type Block, type Frame } from '#lib/engine/voxels/town';
import { placeOf } from '#lib/visit/city/metropolis/nav/plan';
import { container, crane } from '#lib/visit/city/metropolis/wards/ward-kit';

/** The middle of the way through the harbour (the line `u = 0`), in the world. */
const [CX, , CZ] = placeOf('harbour').centre;
const MIDDLE: [number, number] = [CX, CZ - 5];

/**
 * The quay's measures: the floor the buildings stand on (the feet's ground), each row's front
 * line across the way (north and south), how far along the rows run, and the deck's reach.
 */
export const QUAY = {
    floor: 5.6,
    north: 16,
    south: -16,
    s0: -66,
    s1: 34,
    /** The deck's top, a coarse cube under the floor, and how far down its piles go. */
    deck: 5.6,
    piles: -8
} as const;

/** The quay's grid in the world: `u` runs north (toward `-z`), `s` east (`+x`); a turn, not a mirror. */
export const QUAY_FRAME: Frame = {
    at: ([u, y, s]) => [MIDDLE[0] + s, y, MIDDLE[1] - u],
    x: [0, 0, -1],
    z: [1, 0, 0]
};

/** Where a world point is on the quay's grid: `[u, s]`. */
export const onQuay = (x: number, z: number): [number, number] => [MIDDLE[1] - z, x - MIDDLE[0]];

/** The rows: warehouses and offices, low (it is only a quay), no two neighbours the same height. */
export const ROWS: readonly Building[] = (() => {
    const random = rng(41);
    const out: Building[] = [];
    for (const side of [1, -1] as const) {
        let s = QUAY.s0;
        let last = 0;
        while (s < QUAY.s1 - 8) {
            const width = Math.min(QUAY.s1 - s, 12 + Math.floor(random() * 4) * 3);
            // the container yard: a gap in the south row
            if (side === -1 && s > -30 && s < -14) {
                s += 18;
                continue;
            }
            let storeys = 2 + Math.floor(random() * 4);
            if (storeys === last) storeys = storeys === 5 ? 3 : storeys + 1;
            last = storeys;
            const style = styleOf(random, storeys);
            out.push({
                side,
                s0: s,
                s1: s + width,
                storeys,
                depth: 12 + Math.floor(random() * 3) * 3,
                seed: random(),
                // warehouses are shuttered more often than not, and a quay has no balconies
                style: {
                    ...style,
                    shop: random() < 0.7 ? 'shutter' : 'glass',
                    balconies: false
                }
            });
            s += width + (random() < 0.3 ? 3 : 0);
        }
    }
    return out;
})();

/** The front line of a row (`u`), by its side. */
const faceOf = (side: 1 | -1) => (side > 0 ? QUAY.north : -QUAY.south);

/** The deck under the rows, on piles down into the water. */
const deck = (blocks: Blocks) => {
    const put = putter(blocks, 0.23, QUAY.deck, QUAY.piles);
    for (const side of [1, -1] as const) {
        const near = side * (faceOf(side) - 3);
        const far = side * (faceOf(side) + 24);
        box(put, [near, far], [QUAY.deck - COARSE, QUAY.deck], [QUAY.s0 - 3, QUAY.s1 + 3], Material.Stone, COARSE);
        // the piles, in rows, down into the water
        for (let s = QUAY.s0; s <= QUAY.s1; s += 9)
            for (let u = faceOf(side) + 3; u <= faceOf(side) + 22; u += 9)
                box(put, [side * u, side * u + side * COARSE], [QUAY.piles, QUAY.deck - COARSE], [s, s + COARSE], Material.Concrete, COARSE);
        // the quay's edge along the way: a kerb, with bollards every so often
        for (let s = QUAY.s0 - 3; s < QUAY.s1 + 3; s += FINE) {
            put(near, QUAY.deck + FINE / 2, s, Material.Stone);
            const post = Math.round((s - QUAY.s0) / FINE) % 16 === 0;
            if (post) for (let y = QUAY.deck + FINE; y < QUAY.deck + 2; y += FINE / 2) put(near + side * FINE, y, s, Material.Metal, FINE / 2);
        }
    }
};

/** A lamp on a post before the fronts: a tall pole, an arm over the way, a warm lantern. */
const lamp = (put: Put, u: number, s: number, side: 1 | -1) => {
    const high = 9;
    for (let y = QUAY.floor; y < QUAY.floor + high; y += FINE / 2) put(u, y, s, Material.Metal, FINE / 2);
    for (let d = 0; d < 2.5; d += FINE / 2) put(u - side * d, QUAY.floor + high, s, Material.Metal, FINE / 2);
    put(u - side * 2.5, QUAY.floor + high - FINE, s, Material.Lantern);
};

/** The container yard, in the south row's gap: stacks two and three high, each its own colour. */
const yard = (blocks: Blocks) => {
    const random = rng(43);
    const [u0, s0] = [-QUAY.south, -30];
    for (let row = 0; row < 3; row++)
        for (let col = 0; col < 2; col++) {
            const high = 1 + Math.floor(random() * 3);
            for (let k = 0; k < high; k++) {
                const seed = random();
                const put = putter(blocks, seed, QUAY.floor + 9, QUAY.floor);
                container(put, [-(u0 + 2 + row * 3.75), QUAY.floor + k * 3, s0 + 1 + col * 7.5]);
            }
        }
};

/** Every cube of the quay, on its own grid. */
export const quayBlocks = (): Block[] => {
    const blocks = new Blocks({ origin: [0, QUAY.floor, 0] });
    for (const b of ROWS) Frontage.of(b, { floor: QUAY.floor, face: faceOf(b.side) }).emit(blocks);
    // the lamps: one before every other building's front
    ROWS.forEach((b, i) => {
        if (i % 2) return;
        const put = putter(blocks, b.seed, QUAY.floor + 10, QUAY.floor);
        lamp(put, b.side * (faceOf(b.side) - 1.5), (b.s0 + b.s1) / 2, b.side);
    });
    // over the water at the north quay's west end
    crane(blocks, [QUAY.north + 20, QUAY.s0 + 6], QUAY.floor);
    yard(blocks);
    deck(blocks);
    return blocks.out;
};

let memo: ReturnType<typeof packBlocks> | undefined;

/** The quay's cubes, packed for the town shader, in the world. */
export const quayCubes = () => (memo ??= packBlocks(quayBlocks(), QUAY_FRAME));
