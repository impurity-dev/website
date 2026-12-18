/**
 * What stands in and over the street: the road and its pavements, the rail on its pillars, the
 * vending machines, the noodle stall (and where its steam rises), wires and lanterns across,
 * the arms the signs hang from, and the tentacles grown only once the world has turned. Pure.
 */
import { rng } from '#lib/engine/shared/rng';
import { tendril } from '#lib/engine/voxels/lattice';
import { Blocks, Material } from '#lib/engine/voxels/town';
import { FLOOR, LENGTH, HALF, RAIL, FINE, COARSE, STOREY, streetPoint, GATE, VENDING, STALL, PAVEMENT, PAVED, putter, rowY, box } from '#lib/visit/street/layout';
import { inWay } from '#lib/visit/street/clearance';
import { BUILDINGS } from './buildings';
import { fateOf } from '#lib/visit/street/alive';
import { SIGNS } from '#lib/visit/street/signage/signs';

/**
 * Steam off the stall's pot: where it rises from, and the way it drifts, out from under the
 * awning into the street.
 */
export const STALL_STEAM = (() => {
    const at = streetPoint(STALL.s + 3, STALL.side * (HALF - 1.9), FLOOR + 2 * FINE + 5.4);
    const out = streetPoint(STALL.s + 3, STALL.side * (HALF - 2.9), 0);
    return { at, drift: [(out[0] - at[0]) * 1.1, (out[2] - at[2]) * 1.1] as [number, number] };
})();

/**
 * The road between the kerbs: wet asphalt, a broken line down its middle, a crossing, the odd
 * drain cover; and the alley floor under the rail.
 */
export const road = (blocks: Blocks) => {
    const put = putter(blocks, 0.61, 1);
    const edge = HALF - PAVEMENT.wide - FINE;
    const y = rowY(0);
    const crossing = (s: number) => s > 96 && s < 102;
    const covers = [
        [-6, 3],
        [20, -4],
        [61, 5],
        [110, -6]
    ];
    for (let s = GATE.s + FINE / 2; s < LENGTH; s += FINE) {
        const reach = edge;
        for (let u = -reach + FINE / 2; u < reach; u += FINE) {
            const middle = Math.abs(u) < FINE / 2 + 1e-6 && Math.floor((s - GATE.s) / 3) % 2 === 0;
            const zebra = crossing(s) && Math.abs(u) < edge - 1.5 && Math.floor((u + edge) / 1.5) % 2 === 0;
            const cover = covers.some(([cs, cu]) => Math.abs(s - cs) < 1.5 && Math.abs(u - cu) < 1.5);
            put(u, y, s, cover ? Material.Trim : middle || zebra ? Material.Paint : Material.Asphalt);
        }
    }
};

/** The pavements either side, kerbed. */
export const pavements = (blocks: Blocks) => {
    const put = putter(blocks, 0.13, 1);
    for (const side of [1, -1] as const)
        for (const [s0, s1] of [[GATE.s, LENGTH]] as const) {
            const [u0, u1] = side > 0 ? [HALF - PAVEMENT.wide, HALF] : [-HALF, -HALF + PAVEMENT.wide];
            box(put, [u0, u1], [FLOOR, PAVED], [s0, s1], Material.Stone);
            const kerb = side > 0 ? u0 : u1 + FINE;
            box(put, [kerb - FINE, kerb], [FLOOR, PAVED], [s0, s1], Material.Trim);
        }
};

export const vending = (blocks: Blocks) =>
    VENDING.forEach(({ s, side }, i) => {
        const put = putter(blocks, 0.5 + i * 0.03, 6);
        const u = side * (HALF - 0.375);
        box(put, [u, u - side * 1.5], [PAVED, PAVED + 6], [s, s + 2.25], Material.Metal);
        // the lit face, the buttons and the slot
        box(put, [u - side * 1.5, u - side * 2.25], [PAVED + 2.25, PAVED + 5.25], [s + 0.375, s + 1.875], Material.Screen);
        box(put, [u - side * 1.5, u - side * 2.25], [PAVED + 0.75, PAVED + 1.5], [s + 0.375, s + 1.875], Material.Trim);
    });

export const stall = (blocks: Blocks) => {
    const put = putter(blocks, 0.62, 10);
    const wall = STALL.side * HALF;
    const at = (d: number) => wall - STALL.side * d;
    const [s0, s1] = [STALL.s, STALL.s + STALL.long];
    // the counter, lit warm under its top
    box(put, [at(4.5), at(5.25)], [PAVED, PAVED + 3], [s0, s1], Material.Trim);
    box(put, [at(4.5), at(5.25)], [PAVED + 2.25, PAVED + 3], [s0, s1], Material.Warm);
    box(put, [at(3.75), at(6)], [PAVED + 3, PAVED + 3.75], [s0, s1], Material.Stone);
    // the back: shelves and a pot, dark under the awning
    box(put, [at(0), at(1.5)], [PAVED, PAVED + 7], [s0, s1], Material.Metal);
    box(put, [at(1.5), at(2.25)], [PAVED + 3.75, PAVED + 5.25], [s0 + 2, s0 + 4], Material.Metal);
    // the awning, sloping out over the street, and the curtain hanging from its edge
    for (let d = 0; d <= 7; d += FINE) for (let s = s0 - 0.75; s <= s1 + 0.75; s += FINE) put(at(d), PAVED + 10 - d * 0.35, s, Material.Awning);
    for (let s = s0; s <= s1; s += FINE * 2) for (let y = PAVED + 6.5; y < PAVED + 7.6; y += FINE) put(at(7), y, s, Material.Awning);
    // its poles, and stools along the counter
    for (const s of [s0 - 0.5, s1 + 0.5]) box(put, [at(7), at(7.75)], [PAVED, PAVED + 7.6], [s, s + FINE], Material.Metal);
    for (let s = s0 + 1; s < s1; s += 2.5) {
        box(put, [at(6.75), at(7.5)], [PAVED, PAVED + 2.25], [s, s + FINE], Material.Metal);
        box(put, [at(6.4), at(7.9)], [PAVED + 2.25, PAVED + 3], [s - 0.375, s + 1.125], Material.Trim);
    }
    // lanterns under the awning
    for (let s = s0 + 1; s < s1; s += 3) {
        put(at(6), PAVED + 7.5, s, Material.Lantern);
        put(at(6), PAVED + 8.25, s, Material.Lantern);
    }
};

/** Wires slung roof to roof, and strings of lanterns across the street. */
export const overhead = (blocks: Blocks) => {
    const thin = FINE / 2;
    const sling = (s: number, y0: number, sag: number, skew: number, seed: number) => {
        const put = putter(blocks, seed, 40);
        for (let u = -HALF; u <= HALF; u += thin * 0.8) {
            const t = (u + HALF) / (2 * HALF);
            put(u, y0 - sag * Math.sin(t * Math.PI), s + skew * t, Material.Trim, thin);
        }
    };
    // none across the station, which bridges the street there
    const clear = (s: number) => Math.abs(s - (RAIL.s - 3)) > 16;
    for (let s = 8, i = 0; s < LENGTH - 4; s += 13, i++) if (clear(s)) sling(s, 22 + (i % 3) * 6, 2 + (i % 2), i % 2 ? 3 : 0, 0.2 + i * 0.01);
    for (let s = 12, i = 0; s < LENGTH - 16; s += 14, i++) {
        if (!clear(s)) continue;
        const y0 = 16 + (i % 2) * 2;
        sling(s, y0 + 0.6, 1.5, 0, 0.3);
        for (let u = -HALF + 3; u <= HALF - 3; u += 4) {
            const t = (u + HALF) / (2 * HALF);
            const y = y0 - 1.5 * Math.sin(t * Math.PI);
            // each its own seed, so each goes out in its own time
            const put = putter(blocks, (i * 7 + Math.round(u) + 20) / 97, 40);
            // a paper lantern of small cubes, two by two and three tall, capped dark at each end
            for (let dy = 0; dy < 3; dy++) for (const du of [0, thin]) for (const ds of [0, thin]) put(u + du, y - dy * thin, s + ds, Material.Lantern, thin);
            for (const du of [0, thin])
                for (const ds of [0, thin]) {
                    put(u + du, y + thin, s + ds, Material.Trim, thin);
                    put(u + du, y - 3 * thin, s + ds, Material.Trim, thin);
                }
        }
    }
};

/** Whether a cube of a tentacle at `u`, `y`, `s` would come near anyone's head or shoulders. */
const brushes = (u: number, y: number, s: number) =>
    [-1, 0, 1].some((du) => [-1, 0, 1].some((dy) => [-1, 0, 1].some((ds) => inWay(u + du * COARSE, y + dy * FINE, s + ds * COARSE))));

/**
 * Tentacles, grown only once the world has turned: out of the buildings' fronts, reaching
 * across and down into the street. Calm, they are not drawn at all (the shader hides them).
 */
export const tentacles = (blocks: Blocks) =>
    BUILDINGS.filter((b) => fateOf(b.seed) === 'tentacles').forEach((b) => {
        const random = rng(Math.floor(b.seed * 1e6));
        // two of them: one high over the way, one lower
        for (const [low, high] of [
            [0.5, 0.8],
            [0.3, 0.5]
        ]) {
            const s = b.s0 + (b.s1 - b.s0) * (0.25 + random() * 0.5);
            const y = FLOOR + b.storeys * STOREY * (low + random() * (high - low));
            const cells = tendril({
                from: [b.side * HALF, y, s],
                to: [-b.side * (random() * (HALF - 3)), FLOOR + 6 + random() * 14, s + (random() - 0.5) * 30],
                sag: 6,
                thickness: 1,
                seed: b.seed
            });
            // fattened toward the root: each cell doubled up, and along the street
            for (const {
                at: [x, y, z],
                along
            } of cells)
                for (const dy of along < 0.7 ? [0, COARSE] : [0])
                    for (const ds of along < 0.4 ? [0, COARSE] : [0])
                        // well clear of every way, its whole width and a little more
                        if (!brushes(x, y + dy, z + ds)) blocks.add(x, y + dy, z + ds, COARSE, Material.Tendril, b.seed, along);
        }
    });

/** Metal arms holding each hung sign out from its wall. */
export const brackets = (blocks: Blocks) => {
    const put = putter(blocks, 0.7, 40);
    for (const sign of SIGNS) {
        if (!sign.hung) continue;
        const { s, side, y } = sign.hung;
        const reach = sign.vertical ? ([...sign.text].length * sign.size) / 2 : sign.size / 2;
        for (const dy of [reach, -reach]) for (let d = 0; d <= 2; d += FINE / 2) put(side * (HALF - d), y + dy, s, Material.Metal, FINE / 2);
    }
};
