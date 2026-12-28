/**
 * What the tentacle people do and how long it takes (owner, 2026-12-26 and after): the numbers of the pack that follows you and of each
 * way one comes for you (a pounce, a rush, a charge, a slide, a drop). Pure: nothing here moves.
 */
import { BUDGET } from '#lib/visit/street/ways/budget';

/**
 * How near to your eyes any of the Watcher's people ever come in play (owner, 2026-12-26: every
 * meeting was far too close): the pack, a pounce, a rush, the one that slides, a blocker, and a mouth's
 * cubes (twice over). Only being caught (`taking`) is nearer, and that is a fall of the world, not a meeting.
 */
export const ENCOUNTER = { clear: 12 } as const;

export const PACK = {
    many: BUDGET.pack.many,
    /** How far behind you the first comes into being, and how far apart they run. */
    start: 34,
    apart: 3,
    /** At most `near` of them are inside `crowd` of you (owner, 2026-12-26: leave one or two up close); the rest run in a mass beyond it. */
    few: BUDGET.pack.near,
    crowd: 40,
    /** To each side of the trail, at most. */
    aside: 2,
    /** How near on the ground two of them (or one of them and a fight's) may stand: closer, and they are pushed apart (`entity/spacing.ts`). */
    body: 2.4,
    /** How far back they are knocked as one of them is killed. */
    knock: 8,
    /** Seconds they take to fall back by it. */
    knocked: 0.4,
    /** As near as they come, and as far as they are ever left. */
    near: 28,
    far: 54,
    /** Their speed (you run at 32), and as they take you. */
    speed: 26,
    pounce: 70,
    /** On top of you, and held off by the snow globe. */
    on: 3.5,
    held: 10,
    /** At the chase's height (`pressure` 1): as near as they come, as fast, and torn at the edges. */
    closest: 18,
    fastest: 34,
    torn: 0.3
} as const;

/** The pack at `pressure` (0, the chase's first leg, to 1, its last): nearer, faster, more torn. */
export const pressed = (pressure: number) => {
    const p = Math.max(0, Math.min(1, pressure));
    return {
        near: PACK.near + (PACK.closest - PACK.near) * p,
        speed: PACK.speed + (PACK.fastest - PACK.speed) * p,
        torn: PACK.torn * p
    };
};

/**
 * A pounce (a fight of the chase): one of them stops, crouches `crouch` seconds, then leaps at
 * you over `flight` seconds, `high` at the top of its arc, coming down `short` of your feet:
 * the window to kill it in; glitching at least `torn` all the while. On the world's clock. A low leap (owner, 2026-12-28: the next attack
 * after the jump "aims really high"): it stays in the view's height, so the shot and the head do not look up into the sky for it.
 */
export const POUNCE = { crouch: 0.6, flight: 3.5, high: 1.5, short: ENCOUNTER.clear, torn: 0.6 } as const;

/**
 * A rush (a fight: one gets inside your reach): it runs at you over `close` seconds and stands
 * `reach` from you, a little lifted, until it has you or is struck; struck, it is thrown `far`
 * back over `seconds`, up `high`, tearing apart.
 */
export const RUSH = { close: 1.2, reach: ENCOUNTER.clear, lift: 0.4 } as const;
export const THROWN = { far: 16, high: 2.5, seconds: 0.5 } as const;

/**
 * Later in the chase they are quicker: at `pressure` 1 (its last leg) a fight's every part takes
 * this share less time (the window to type in, and the leap or rush that fills it).
 */
export const TIGHTER = 0.15;

/** The share of its time a fight takes at `pressure` (1 at the chase's start). */
export const quicknessOf = (pressure: number) => 1 - TIGHTER * Math.max(0, Math.min(1, pressure));

/**
 * One in your way comes from at least `back` beyond its spot, and far enough off (`fog`) to be lost
 * in the haze, and walks in at `speed`. Nothing of the pack ever appears in view: it is shown only
 * once it is out of it, or beyond the fog.
 */
export const ENTER = { back: 28, speed: 24, fog: 70 } as const;

/**
 * The first fights charge at you out of the way ahead (owner, 2026-12-27): it sets out `from` ahead
 * of your feet, in the haze, and closes on you as the fight's own clock runs, ending as far off as
 * the fight's `short` says, never nearer. Its tentacles whip, more as it comes (`whip` of `Chaser`).
 * The very first fight (owner, 2026-12-28) comes from behind instead, out of the street `behind` back of you, between you and the mouth
 * (which is never nearer than `GAP.near` 40), and never from under the arcade.
 */
export const CHARGE = { from: 56, whip: 1.4, behind: 34 } as const;

/**
 * The one in the wrecked car (a fight): it slides back and forth along the aisle behind you,
 * `period` seconds a pass, between `far` and `near` of you; it can be shot only within `reach`.
 * Pure: where it is, and whether it is in reach, `t` seconds in.
 */
export const SLIDER = { period: 2.4, near: ENCOUNTER.clear, far: 26, reach: ENCOUNTER.clear + 3 } as const;
export const slideDistance = (t: number) => SLIDER.near + (SLIDER.far - SLIDER.near) * (0.5 + 0.5 * Math.cos((2 * Math.PI * Math.max(0, t)) / SLIDER.period));
export const slideInReach = (t: number) => slideDistance(t) <= SLIDER.reach;

/** A husk dropping off a ledge into the pack: seconds it falls. */
export const DROP = { seconds: 0.7 } as const;

/** Seconds from a pounce beginning to its landing on you. */
export const POUNCE_SECONDS = POUNCE.crouch + POUNCE.flight;

/** How far through its leap a pounce is, `t` seconds in (0 crouching, 1 on you). */
export const leapOf = (t: number) => {
    const k = Math.max(0, Math.min(1, (t - POUNCE.crouch) / POUNCE.flight));
    // slow off the ground, faster as it comes
    return k * k * (2 - k) * 0.5 + k * 0.5;
};
