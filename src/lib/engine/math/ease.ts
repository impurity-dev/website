/** Hold `t` between 0 and 1. */
export const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/** Ease in and out: 0 to 1 with a flat start and end (`t` is held to 0..1). */
export const smooth = (t: number) => {
    const k = clamp01(t);
    return k * k * (3 - 2 * k);
};

/** `smooth` of how far `x` is from `a` to `b`. */
export const smoothstep = (a: number, b: number, x: number) => smooth((x - a) / (b - a));

/** `n` brought into 0..size, also when negative. */
export const wrap = (n: number, size: number) => ((n % size) + size) % size;
