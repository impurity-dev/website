/**
 * The arcade's one palette (owner, 2026-12-14: make the look uniform): cyan, magenta, amber and
 * violet on dark. Lamps, signs, karts, the accent wash and the glass all read these; the `town`
 * shader's indoor neon carries the same four (`ARC_*` in `chunks/palette.wgsl`). Pure.
 */
import type { Rgb } from '#lib/content/locations';

export const CYAN: Rgb = [0.2, 0.9, 1];
export const PINK: Rgb = [1, 0.25, 0.65];
export const AMBER: Rgb = [1, 0.62, 0.15];
export const VIOLET: Rgb = [0.75, 0.4, 1];

/** The four, in the order things are given them. */
export const THEME: readonly Rgb[] = [CYAN, PINK, AMBER, VIOLET];

/** The wash on the room's people and glass: a violet between the four. */
export const WASH: Rgb = [0.9, 0.3, 1];

/** A theme colour for any number (0..1 around the four), blended between neighbours: never a rainbow. */
export const glow = (hue: number): Rgb => {
    const t = (((hue % 1) + 1) % 1) * THEME.length;
    const i = Math.floor(t);
    const a = THEME[i % THEME.length];
    const b = THEME[(i + 1) % THEME.length];
    const k = t - i;
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
};
