import type { Emotion, Look } from '#lib/kit/face/expression';
import type { Gaze } from '#lib/kit/face/gaze';
import { PixelGrid, H, mix, rgba as c, W } from './pixels';

export type Pose = {
    emotion: Emotion;
    look: Look;
    gaze: Gaze;
    clock: number;
    /** 0 to 1: how far something else has hold of them (the picture tears, red flickers). */
    corruption?: number;
    /** 0 to 1: how far they have come apart (the picture falls to pieces, then a flat line). */
    dying?: number;
};

export const CX = W / 2;
export const EYE_Y = 29;
export const EYES = [CX - 5, CX + 5] as const;
export const MOUTH_Y = 38;
export const INK = '#07060c';
export const WHITE = '#f3f1ee';
export const GOLD = '#d9b45a';

/** A stateless sine hash of one number, not a seeded sequence: `rng` cannot stand in for it. */
export const hash = (n: number) => Math.abs(Math.sin(n * 127.1) * 43758.5453) % 1;
export const inside = (cx: number, cy: number, rx: number, ry: number, x: number, y: number) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;

export const BAYER = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5]
];

/** Soft light round some pixels, in three steps and dithered, over empty and dark pixels. */
export const glow = (g: PixelGrid, from: readonly (readonly [number, number])[], tone: string, radius: number) => {
    const steps = [c(mix(tone, '#000000', 0.82)), c(mix(tone, '#000000', 0.6)), c(mix(tone, '#000000', 0.35))];
    for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
            let near = radius;
            for (const [px, py] of from) near = Math.min(near, Math.hypot(px - x, py - y));
            const t = 1 - near / radius;
            if (t <= 0 || t * 16 <= BAYER[y % 4][x % 4]) continue;
            g.set(x, y, steps[Math.min(2, Math.floor(t * 3))]);
        }
};
