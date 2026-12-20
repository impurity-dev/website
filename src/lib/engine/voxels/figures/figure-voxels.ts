import type { Rgb } from '#lib/content/locations';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { Motion, type Voxel } from '#lib/engine/voxels/block';

const IRON: Rgb = [0.06, 0.05, 0.045];

const SKIN: Rgb = [0.5, 0.3, 0.22];

/** A figure's two arms: both at its sides, or the right one raised mid-gesture. */
export const armVoxels = ([x, y, z]: Vec3Tuple, glow: Rgb, raised: boolean): Voxel[] => {
    const size = 0.4;
    const coat: Rgb = [glow[0] * 0.09 + 0.02, glow[1] * 0.09 + 0.02, glow[2] * 0.09 + 0.025];
    const part = (u: number, v: number, forward: number, extra: Partial<Voxel> = {}): Voxel => ({
        p: [x + u * size, y + v * size, z - forward],
        s: [size * 0.96, size * 0.96, 0.7],
        c: coat,
        m: Motion.Pulse,
        p1: 0.015,
        p2: v * 0.35,
        ...extra
    });
    const hanging = (u: number) => Array.from({ length: 8 }, (_, i) => part(u, 9 + i, 0, i === 0 ? { c: SKIN, e: 0.15 } : {}));
    if (!raised) return [...hanging(-6), ...hanging(6)];
    const upper = [16, 15, 14].map((v) => part(6, v, 0));
    // the forearm comes up and out, with an open hand talking
    const fore = [part(7, 14, 0.4), part(8, 15, 0.8), part(9, 16, 1.1)];
    const hand = [
        [10, 17],
        [10, 18],
        [11, 17]
    ].map(([u, v]) => part(u, v, 1.3, { c: SKIN, e: 0.35, m: Motion.Bob, p1: 0.22, p2: 5 }));
    return [...hanging(-6), ...upper, ...fore, ...hand];
};

/**
 * A hooded figure facing the viewer, built in half-size blocks so it reads as a person:
 * boots and parted legs, a long coat, arms hanging clear of it, shoulders, and a hood
 * around a lit visor. Their own colour trims the coat, so each stands out from the dark.
 */
export const figureVoxels = ([x, y, z]: Vec3Tuple, glow: Rgb, arms = true): Voxel[] => {
    const voxels: Voxel[] = [];
    const size = 0.4;
    const coat: Rgb = [glow[0] * 0.09 + 0.02, glow[1] * 0.09 + 0.02, glow[2] * 0.09 + 0.025];
    /** One block at column `u`, row `v` of the figure. */
    const block = (u: number, v: number, extra: Partial<Voxel> = {}) =>
        voxels.push({
            p: [x + u * size, y + v * size, z],
            s: [size * 0.96, size * 0.96, 0.9],
            c: coat,
            m: Motion.Pulse,
            p1: 0.015,
            p2: v * 0.35,
            ...extra
        });
    const trim: Partial<Voxel> = { c: glow, e: 0.9 };

    // legs and boots, apart
    for (let v = 0; v <= 6; v++) {
        for (const u of [-2, -1, 1, 2]) block(u, v, v === 0 ? { c: IRON } : {});
    }
    // coat flaring at the hem, narrowing to the waist, then out to the shoulders
    const halves = [4, 4, 3, 3, 2, 2, 3, 3, 4, 5, 5];
    halves.forEach((half, row) => {
        const v = 7 + row;
        for (let u = -half; u <= half; u++) {
            // the coat's open front and its edges carry their colour
            const lit = u === 0 && row < 9 ? true : Math.abs(u) === half && row % 2 === 0;
            block(u, v, lit ? trim : {});
        }
    });
    // arms hanging clear of the body
    if (arms) voxels.push(...armVoxels([x, y, z], glow, false));
    // the hood: a bright-edged shell around a dark face with a lit visor
    for (let u = -4; u <= 4; u++) {
        for (let v = 18; v <= 25; v++) {
            const round = Math.abs(u) + Math.max(0, v - 22);
            if (round > 5) continue;
            const rim = round >= 4 || v === 25;
            if (rim) block(u, v, { c: coat, e: 0 });
            else
                block(u, v, {
                    p: [x + u * size, y + v * size, z + 0.45],
                    c: [0.006, 0.006, 0.008]
                });
        }
    }
    // the face below the visor: cheeks, a nose, the line of a mouth
    for (let u = -2; u <= 2; u++) {
        for (const v of [19, 20]) {
            if (v === 19 && Math.abs(u) === 2) continue;
            const mouth = v === 19 && Math.abs(u) < 2;
            block(u, v, {
                p: [x + u * size, y + v * size, z + (u === 0 && v === 20 ? -0.2 : 0.05)],
                c: mouth ? [0.09, 0.04, 0.035] : SKIN,
                e: mouth ? 0 : 0.22
            });
        }
    }
    for (let u = -2; u <= 2; u++) {
        block(u, 21, {
            p: [x + u * size, y + 21 * size, z - 0.1],
            c: glow,
            e: u === 0 ? 1.6 : 2.8
        });
    }
    return voxels;
};
