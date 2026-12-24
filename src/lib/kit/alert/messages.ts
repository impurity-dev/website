import type { Vec3Tuple } from '#lib/engine/math/math';

/** What an alert is: a danger coming (`warning`), a hit taken (`hit`), or the visor itself going wrong (`glitch`). */
export type AlertKind = 'warning' | 'hit' | 'glitch';

/**
 * How anything around you tells the visor (owner, 2026-12-23: what we use going forward to show things
 * happening around us): it flashes, points an arrow at the edge toward `at`, and glitches.
 */
export type AlertEvents = {
    /** Something to warn of: a flash and, with `at`, an arrow toward it; `seconds` it lasts (a default per kind). */
    'alert.raised': { kind: AlertKind; at?: Vec3Tuple; seconds?: number };
    /** The visor tries to lock on `at` and cannot (called each frame it is there; `undefined`: nothing to lock on). */
    /** The visor sounds its alarm: a warning ping, or the danger siren (a lock it cannot take, a hostile on it). */
    'alert.sounded': { kind: 'warning' | 'danger' };
    'alert.tracked': { at: Vec3Tuple | undefined; /** `null`: it scanned and found no target there. */ status?: 'null' };
};
