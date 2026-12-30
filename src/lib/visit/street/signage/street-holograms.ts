/**
 * The holograms over the town on the way in: slim ones standing up out of its streets, under
 * your eyes (the city is seen over them), turned toward you as you come. Bent with the line.
 * Pure.
 */
import type { Rgb } from '#lib/content/locations';
import type { Hologram } from '#lib/engine/effects/surface/hologram';
import { HologramSheet, at } from '#lib/environment';
import { AHEAD } from '#lib/visit/street/rail/rail-approach';
import { FLOOR, LINE, RAIL, STREET_FRAME } from '#lib/visit/street/layout';
import { onLine } from '#lib/visit/street/ways/line';

const TINTS: readonly Rgb[] = [
    [1, 0.15, 0.65],
    [0.1, 0.85, 1],
    [1, 0.62, 0.08],
    [0.55, 0.25, 1],
    [0.15, 1, 0.55]
];

/** How far apart along the way, and how high their middles stand. */
const EVERY = 130;

/** A hologram of the town, and how far along the line it stands. */
export type TownHologram = { hologram: Hologram; along: number };

/** How high their middles stand, and how long after what is under it is up each comes on. */
const UP = 11;
const AFTER = 0.2;

/**
 * Seconds since the town round `h` went up, with the train at `front` (`AHEAD`, which lays it:
 * midway through its stagger, up to the hologram's middle; negative: not yet). With no train
 * laying it, it has long been there.
 */
export const sinceLaid = (h: TownHologram, front: number | undefined): number => {
    if (front === undefined) return Infinity;
    const rise = AHEAD.rise * (1 - Math.exp(-UP / AHEAD.ease));
    return (AHEAD.lead - (front - h.along)) / AHEAD.pace - AHEAD.stagger / 2 - rise - AFTER;
};

export const townHolograms = (): TownHologram[] => {
    const hung: TownHologram[] = [];
    const { x, z } = STREET_FRAME;
    for (let u = LINE.tunnel + 90, i = 0; u < LINE.start; u += EVERY, i++) {
        const d = [36, 62, 112, 150][i % 4];
        const [bu, , bs] = onLine([u, FLOOR, RAIL.s - d]);
        const sheet = new HologramSheet({
            // back up the line toward whoever is coming, and a little toward it
            facing: [-x[0] + z[0] * 0.7, -x[2] + z[2] * 0.7],
            wide: 7,
            high: 12,
            tint: TINTS[i % TINTS.length]
        });
        sheet.place(at(STREET_FRAME.at([bu, FLOOR + UP, bs])));
        hung.push({ along: u, hologram: sheet.hologram() });
    }
    return hung;
};
