/**
 * What stands in and over the street: the road and its pavements, the rail on its pillars, the
 * vending machines, the noodle stall (and where its steam rises), wires and lanterns across,
 * the arms the signs hang from, and the tentacles grown only once the world has turned. Pure.
 */
import { rng } from '#lib/core/data/rng';
import { Bracket, LanternString, Pavement, Road, Stall, VendingMachine, Wire, at } from '#lib/environment';
import { tendril } from '#lib/engine/voxels/lattice/lattice';
import { Blocks, Material } from '#lib/engine/voxels/town';
import { FLOOR, LENGTH, HALF, RAIL, FINE, COARSE, STOREY, streetPoint, GATE, VENDING, STALL, PAVEMENT, PAVED, putter, rowY } from '#lib/visit/street/layout';
import { inWay } from '#lib/visit/street/town/clearance';
import { BUILDINGS } from './buildings';
import { fateOf } from '#lib/visit/street/town/alive';
import { SIGNS } from '#lib/visit/street/signage/street-signs';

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
    const asphalt = new Road({
        reach: HALF - PAVEMENT.wide - FINE,
        long: LENGTH - GATE.s,
        crossing: [96, 102],
        covers: [
            [-6, 3],
            [20, -4],
            [61, 5],
            [110, -6]
        ]
    });
    asphalt.place(at([0, rowY(0), GATE.s]));
    asphalt.emit(putter(blocks, 0.61, 1));
};

/** The pavements either side, kerbed. */
export const pavements = (blocks: Blocks) => {
    const put = putter(blocks, 0.13, 1);
    for (const side of [1, -1] as const) {
        const walk = new Pavement({ wall: HALF, side, wide: PAVEMENT.wide, top: PAVED, from: GATE.s, to: LENGTH });
        walk.place(at([0, FLOOR, 0]));
        walk.emit(put);
    }
};

export const vending = (blocks: Blocks) =>
    VENDING.forEach(({ s, side }, i) => {
        const machine = new VendingMachine({ side });
        machine.place(at([side * (HALF - 0.375), PAVED, s]));
        machine.emit(putter(blocks, 0.5 + i * 0.03, 6));
    });

export const stall = (blocks: Blocks) => {
    const noodles = new Stall({ side: STALL.side, long: STALL.long });
    noodles.place(at([STALL.side * HALF, PAVED, STALL.s]));
    noodles.emit(putter(blocks, 0.62, 10));
};

/** Wires slung roof to roof, and strings of lanterns across the street. */
export const overhead = (blocks: Blocks) => {
    const thin = FINE / 2;
    const sling = (s: number, y0: number, sag: number, skew: number, seed: number) => {
        const wire = new Wire({ span: 2 * HALF, sag, skew, thin });
        wire.place(at([-HALF, y0, s]));
        wire.emit(putter(blocks, seed, 40));
    };
    // none across the station, which bridges the street there
    const clear = (s: number) => Math.abs(s - (RAIL.s - 3)) > 16;
    for (let s = 8, i = 0; s < LENGTH - 4; s += 13, i++) if (clear(s)) sling(s, 22 + (i % 3) * 6, 2 + (i % 2), i % 2 ? 3 : 0, 0.2 + i * 0.01);
    for (let s = 12, i = 0; s < LENGTH - 16; s += 14, i++) {
        if (!clear(s)) continue;
        const strings = new LanternString({ span: 2 * HALF, sag: 1.5, every: 4, inset: 3, thin });
        strings.place(at([-HALF, 16 + (i % 2) * 2, s]));
        // each its own seed, so each goes out in its own time
        strings.emit(putter(blocks, 0.3, 40), (u) => putter(blocks, (i * 7 + Math.round(u) + 20) / 97, 40));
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
        const arms = new Bracket({ side, reach: sign.vertical ? ([...sign.text].length * sign.size) / 2 : sign.size / 2 });
        arms.place(at([side * HALF, y, s]));
        arms.emit(put);
    }
};
