/**
 * The puff of steam when you eat or drink: it rises from the bowl or cup in your hands, up past
 * your eyes, and is gone in `WHIFF.life` seconds. Pure shape here; `StreetSet` places it.
 */
import type { Vec3Tuple } from '#lib/engine/math/math';
import type { SteamOptions } from '#lib/engine/effects/particles/steam';

export const WHIFF = { life: 1.5, strength: 0.4, rise: 2.4, size: 0.9, puffs: 18 } as const;

/** Where the plume starts, from the eyes: below and a little in front (over the arms). */
export const WHIFF_BELOW = 0.9;

/** The look of the plume; drifting only when motion is welcome. */
export const whiffOptions = (at: Vec3Tuple, still: boolean): SteamOptions => ({
    at,
    drift: still ? [0, 0] : [0.25, 0.1],
    puffs: WHIFF.puffs,
    life: WHIFF.life,
    rise: still ? 0.4 : WHIFF.rise,
    size: WHIFF.size,
    strength: WHIFF.strength
});

/** How thick it is `t` (0 to 1) through its life: in quickly, out slowly. 0 outside it. */
export const whiffThickness = (t: number) => {
    if (t <= 0 || t >= 1) return 0;
    return Math.min(t / 0.15, 1) * (1 - t) ** 1.5;
};

/** One whiff at a time: `fire` starts it over, `at` is how thick it is now (0 once over). */
export class Whiff {
    private since = Infinity;
    fire = () => {
        this.since = 0;
    };
    update = (dt: number) => {
        this.since += dt;
    };
    get live() {
        return this.since < WHIFF.life;
    }
    /** Thickness, as a share of `WHIFF.strength`. */
    get thickness() {
        return whiffThickness(this.since / WHIFF.life) * WHIFF.strength;
    }
}
