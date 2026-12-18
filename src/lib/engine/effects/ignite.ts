/**
 * A sign of light coming on, as the build reaches it (owner, 2026-12-11): a line snaps out
 * across it, it opens up and down from there in a flash, stutters twice and holds. Pure: how
 * long since its moment in, how big and bright it is out.
 */
export const IGNITE = { line: 0.2, open: 0.55, lasts: 1.5 } as const;

/** Shares of its width and height, and how bright against its usual (over 1: the flash). */
export type Lit = { wide: number; high: number; glow: number };

const DARK: Lit = { wide: 0, high: 0, glow: 0 };
const ON: Lit = { wide: 1, high: 1, glow: 1 };
/** How thick the line is before it opens, as a share of the height. */
const THREAD = 0.03;
/** When it stutters, as shares of what is left once open, and how bright it is then. */
const STUTTERS = [
    [0.18, 0.32],
    [0.52, 0.6]
] as const;
const STUTTER = 0.12;
const FLASH = 2.4;

const ease = (u: number) => {
    const k = Math.max(0, Math.min(1, u));
    return k * k * (3 - 2 * k);
};

/** `since` its moment, in seconds (before it: dark). `still`: simply on, for less motion. */
export const ignite = (since: number, still = false): Lit => {
    if (since <= 0) return DARK;
    if (still || since >= IGNITE.lasts) return ON;
    if (since < IGNITE.line) return { wide: ease(since / IGNITE.line), high: THREAD, glow: FLASH };
    if (since < IGNITE.open) {
        const opened = ease((since - IGNITE.line) / (IGNITE.open - IGNITE.line));
        return { wide: 1, high: THREAD + (1 - THREAD) * opened, glow: FLASH };
    }
    const k = (since - IGNITE.open) / (IGNITE.lasts - IGNITE.open);
    const out = STUTTERS.some(([from, to]) => k >= from && k < to);
    return { wide: 1, high: 1, glow: out ? STUTTER : 1 + (FLASH - 1) * (1 - k) ** 3 };
};
