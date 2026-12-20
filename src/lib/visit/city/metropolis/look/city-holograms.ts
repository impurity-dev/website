/**
 * The city's holograms: great sheets of moving light hung over its wards, looking out west
 * over the water (the way in, and the way a request comes). Pure.
 */
import type { Rgb } from '#lib/content/locations';
import type { Hologram } from '#lib/engine/effects/surface/holograms';
import { HologramSheet, at } from '#lib/environment';
import type { WardId } from '#lib/sims/topology';
import { HEIGHTS, placeOf } from '#lib/visit/city/metropolis/nav/plan';

const CYAN: Rgb = [0.1, 0.85, 1];
const ROSE: Rgb = [1, 0.15, 0.65];
const AMBER: Rgb = [1, 0.62, 0.08];
const VIOLET: Rgb = [0.55, 0.25, 1];
const MINT: Rgb = [0.15, 1, 0.55];

/** Which ward each stands by, how far north or south of it, how high up it (a share), its size and colour. */
const HUNG: readonly [WardId, number, number, number, number, Rgb][] = [
    ['harbour', -62, 2.6, 34, 52, CYAN],
    ['edge', 66, 0.62, 42, 66, ROSE],
    ['service-row', -70, 0.7, 52, 40, AMBER],
    ['cache-market', 64, 0.9, 38, 60, MINT],
    ['ledger-quarter', -66, 0.5, 46, 74, VIOLET],
    ['canals', 60, 0.75, 54, 36, CYAN],
    ['derived-yards', -62, 0.66, 36, 58, ROSE],
    ['bridgehead', 66, 0.8, 44, 44, AMBER],
    ['tower', 78, 0.34, 48, 84, VIOLET],
    ['tower', -84, 0.52, 40, 56, CYAN]
];

export const CITY_HOLOGRAMS: readonly Hologram[] = HUNG.map(([ward, aside, up, wide, high, tint]) => {
    const [x, , z] = placeOf(ward).centre;
    const sheet = new HologramSheet({ facing: [-1, 0], wide, high, tint });
    sheet.place(at([x - 34, HEIGHTS[ward] * up, z + aside]));
    return sheet.hologram();
});
