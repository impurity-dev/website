/**
 * A block: what places and figures are composed from, in their own units. Nothing draws one as it
 * is: `latticed` turns them into cells of the lattice.
 */
import type { Rgb } from '#lib/content/locations';
import type { Vec3Tuple } from '#lib/engine/shared/math';

/** How a block was meant to move; on the lattice it becomes a way a cell moves (`latticed`). */
export enum Motion {
    Static = 0,
    /** Emission blinks on/off. p1 = rate (Hz). */
    Blink = 1,
    /** Falls (or rises if p1 < 0) and wraps. p1 = speed, p2 = column height centred on origin.y. */
    Fall = 2,
    /** Orbits the realm's vertical axis. p1 = angular speed (rad/s). */
    Orbit = 3,
    /** Rides outward from the axis and wraps. p1 = speed, p2 = max radius. */
    Ring = 4,
    /** Hovers up and down. p1 = amplitude, p2 = frequency. */
    Bob = 5,
    /** Swells and contracts, glowing on the swell. p1 = amplitude, p2 = phase (use path distance for travelling pulses). */
    Pulse = 6
}

export type Voxel = {
    p: Vec3Tuple;
    /** Uniform size or per-axis size. Default 1. */
    s?: number | Vec3Tuple;
    /** Its colour. */
    c: Rgb;
    /** Emission strength (HDR; > 1 blooms). Default 0. */
    e?: number;
    m?: Motion;
    p1?: number;
    p2?: number;
    /** Lettering: places have none now, and a test holds them to it. */
    rigid?: boolean;
    /** What it is made as (not drawn differently by itself): `real` facade, `grown`, or `corrupted`. */
    kind?: 'real' | 'grown' | 'corrupted';
};
