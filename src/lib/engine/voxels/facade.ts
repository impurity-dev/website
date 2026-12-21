/**
 * What a building is measured and described in: the cube sizes, a storey, the `Put` that lays a cube
 * on a building's grid (`u` across its street, `y` up, `s` along it), a `box`, and a `Style` drawn
 * from a seed (no two alike). The buildings themselves are `environment` (`Frontage`).
 */
import type { Blocks, MaterialId } from './town';

/** The fine cube, seen up close (a person is about eight of them tall), and the coarse one. */
export const FINE = 0.75;

export const COARSE = 1.5;

/** A storey, in fine rows (9.75 units: a door is a little taller than a person). */
export const STOREY_ROWS = 13;

export const STOREY = STOREY_ROWS * FINE;

/** A cube on a building's grid: `u` across, `y` up, `s` along. */
export type Put = (u: number, y: number, s: number, material: MaterialId, size?: number) => void;

/** Lays cubes of one structure, its light swelling from `floor` up to `top`. */
export const putter =
    (blocks: Blocks, seed: number, top: number, floor: number): Put =>
    (u, y, s, material, size = FINE) =>
        blocks.add(u, y, s, size, material, seed, (y - floor) / Math.max(1, top - floor));

/** Fill a box of cubes, every slot or (`hollow`) only its outside. */
export const box = (put: Put, [u0, u1]: [number, number], [y0, y1]: [number, number], [s0, s1]: [number, number], material: MaterialId, size = FINE, hollow = false) => {
    const steps = (a: number, b: number) => {
        const out: number[] = [];
        const [lo, hi] = a < b ? [a, b] : [b, a];
        for (let v = lo + size / 2; v < hi + 1e-6; v += size) out.push(v);
        return out;
    };
    const us = steps(u0, u1);
    const ys = steps(y0, y1);
    const ss = steps(s0, s1);
    us.forEach((u, i) =>
        ys.forEach((y, j) =>
            ss.forEach((s, k) => {
                const edge = i === 0 || i === us.length - 1 || j === 0 || j === ys.length - 1 || k === 0 || k === ss.length - 1;
                if (!hollow || edge) put(u, y, s, material, size);
            })
        )
    );
};

/** Where a building stands: the floor under it, and its front's line across its street. */
export type Ground = { floor: number; face: number };

/** How a building's front is dressed. */
export type Style = {
    /** Windows in a bay, in fine cubes, and the pier between bays. */
    window: number;
    pier: number;
    /** Paler bands at each floor. */
    bands: boolean;
    balconies: boolean;
    fireEscape: boolean;
    /** A drainpipe down one edge. */
    pipe: boolean;
    /** The storey from which the front steps back, if it does. */
    setback?: number;
    shop: 'glass' | 'shutter';
    /** Neon tubes up an edge and along the first floor. */
    neon: boolean;
    /** On the roof. */
    tank: boolean;
    antenna: boolean;
    dish: boolean;
};

/** A building of the street's two rows. */
export type Building = {
    side: 1 | -1;
    /** From and to, along the street. */
    s0: number;
    s1: number;
    storeys: number;
    /** How deep it is, back from its front. */
    depth: number;
    seed: number;
    style: Style;
};

export const styleOf = (random: () => number, storeys: number): Style => {
    const balconies = random() < 0.35;
    return {
        window: 3 + Math.floor(random() * 3),
        pier: 2 + Math.floor(random() * 2),
        bands: random() < 0.6,
        balconies,
        fireEscape: !balconies && random() < 0.45,
        pipe: random() < 0.6,
        setback: random() < 0.35 ? Math.max(3, storeys - 2 - Math.floor(random() * 2)) : undefined,
        shop: random() < 0.55 ? 'glass' : 'shutter',
        neon: random() < 0.6,
        tank: random() < 0.55,
        antenna: random() < 0.6,
        dish: random() < 0.35
    };
};
