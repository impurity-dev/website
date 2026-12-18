/**
 * Sheet and fork lightning in the calm sky: when it strikes, which way it is, and how bright it
 * is now. Seeded by the clock, so it is the same however you got here. The `sky` shader draws it.
 */
import { rng } from '#lib/engine/shared/rng';

export const LIGHTNING = {
    /** Seconds to each chance of a strike, how often one is taken, and how long it lasts. */
    every: 4,
    odds: 0.75,
    lasts: 0.7
} as const;

export type Strike = {
    /** Which way, as an angle round the vertical. */
    bearing: number;
    /** 0 (none) to 1. */
    bright: number;
    /** What shapes its fork. */
    seed: number;
};

const NONE: Strike = { bearing: 0, bright: 0, seed: 0 };

/** The lightning `time` seconds in. */
export const strikeAt = (time: number): Strike => {
    const turn = Math.floor(time / LIGHTNING.every);
    const random = rng(7919 + turn * 131);
    random();
    if (random() >= LIGHTNING.odds) return NONE;
    const start = turn * LIGHTNING.every + random() * (LIGHTNING.every - LIGHTNING.lasts);
    const into = time - start;
    if (into < 0 || into >= LIGHTNING.lasts) return NONE;
    // a first stroke, then a second down the same path
    const flicker = Math.exp(-into * 14) + 0.8 * Math.exp(-(((into - 0.26) * 14) ** 2));
    return {
        bearing: random() * Math.PI * 2,
        bright: Math.min(1, flicker),
        seed: random() * 100
    };
};

/** Whether a strike began between two moments of the sky. */
export const struckBetween = (before: number, now: number) => strikeAt(before).bright === 0 && strikeAt(now).bright > 0;
