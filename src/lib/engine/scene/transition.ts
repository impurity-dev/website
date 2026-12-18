import type { Rgb } from '#lib/content/locations';
import type { Pose } from '#lib/engine/cameras/director';
import { clamp01, smoothstep } from '#lib/engine/shared/ease';
import { lerp3 } from '#lib/engine/voxels/shapes';

/**
 * A realm-to-realm jump, fast and violent:
 *   out   — the camera lunges toward the exit while the lens widens (speed warp)
 *   cover — a wall of voxels in the destination's colour floods the screen
 *   swap  — behind the wall, the old realm vanishes and the new one appears
 *   in    — the camera bursts out of the entry point and brakes into the view
 */
export type Timing = {
    out: number;
    coverStart: number;
    hold: number;
    in: number;
    reveal: number;
};

export const TIMING: Timing = {
    out: 0.48,
    coverStart: 0.26,
    hold: 0.06,
    in: 0.62,
    reveal: 0.34
};

/**
 * Through a door, between the city and a place: a warp gate. The camera is carried to the
 * door's mouth while the world flies apart, block by block (toward the door going in, away
 * from the camera coming out), and by the time it is gone the realm is put away: nothing of
 * either world is left to show through. A wormhole then forms round the camera, built and
 * broken in rings, split by lightning, streaming faster and faster; a light at the far end
 * comes on and swells until it fills the view; and the camera is in the new place, which is
 * made again from the same chaos as the light recedes. The numbers are the moments, in
 * seconds:
 *
 *   gathered  the camera is at the door
 *   emptied   the world is gone; the old realm is put away
 *   formed    the tunnel is whole
 *   lightOn   the light at the end comes on
 *   cut       the light has filled the view: the new realm is shown, unmade, and the camera is in it
 *   settled   the light and tunnel are gone and the new place is whole
 */
export const PORTAL_TIMING: Timing = {
    out: 0.8,
    coverStart: 0.55,
    hold: 2.2,
    in: 1.2,
    reveal: 0
};

/** The moments of a trip through a door, in seconds from its start. */
export const TRIP = {
    gathered: 0.6,
    emptied: PORTAL_TIMING.out,
    formed: 1.5,
    lightOn: 1.9,
    cut: PORTAL_TIMING.out + PORTAL_TIMING.hold,
    settled: PORTAL_TIMING.out + PORTAL_TIMING.hold + 1.0,
    total: PORTAL_TIMING.out + PORTAL_TIMING.hold + PORTAL_TIMING.in
} as const;

/** How long the tunnel takes to fall away once the light has filled the view. */
const TUNNEL_FALL = 0.7;

/**
 * The way into the world ends in the voxels of a trip through a door: from `start` (a trip
 * second, the world already gone), `cut` seconds to the light filling the view, `total` in all.
 */
export const WARP_IN = {
    start: TRIP.emptied,
    cut: TRIP.cut - TRIP.emptied,
    total: TRIP.cut + TUNNEL_FALL - TRIP.emptied
} as const;

/**
 * When the Watcher intercepts a jump, time slows between `from` and `until` (just short
 * of the voxel wall) and stays there until you answer.
 */
export const INTERCEPT = { from: 0.13, until: 0.24, crawl: 0.03, worldRate: 0.3 } as const;

/** The transition clock after `delta` seconds, held back while intercepted. */
export const advanceElapsed = (elapsed: number, delta: number, intercepted: boolean, timing: Timing = TIMING) => {
    // the same window, in the same proportion, however long the jump is
    const from = timing === TIMING ? INTERCEPT.from : timing.coverStart * 0.5;
    const until = timing === TIMING ? INTERCEPT.until : timing.coverStart * 0.92;
    if (!intercepted || elapsed >= until) {
        // already past the point of no return, or free to go
        return intercepted && elapsed < timing.out ? Math.max(elapsed, until) : elapsed + delta;
    }
    if (elapsed < from) return Math.min(from, elapsed + delta);
    return Math.min(until, elapsed + delta * INTERCEPT.crawl);
};

export const BASE_FOV = 0.8;
export const WARP_FOV = 1.3;

export const SWAP_AT = TIMING.out;
export const IN_START = TIMING.out + TIMING.hold;
export const TRANSITION_DURATION = IN_START + TIMING.in;

/** How long a jump with this timing lasts, and when it swaps. */
export const durationOf = (timing: Timing) => timing.out + timing.hold + timing.in;

export type TransitionPlan = {
    from: Pose;
    /** Where the lunge out is headed. */
    out: Pose;
    /** Where the camera bursts in from in the destination. */
    entry: Pose;
    /** Where the burst in comes to rest (the destination's rig at t = 0). */
    rest: Pose;
    color: Rgb;
    /** The lens where it leaves from and where it lands, so that neither end snaps. */
    lens?: { from: number; to: number };
    /** Through a door: a warp gate (see `PORTAL_TIMING`). */
    portal?: boolean;
    /** Going in (from the city to a place) or coming out (from a place): how the world breaks apart. */
    direction?: 'in' | 'out';
};

export type TransitionFrame = {
    pose: Pose;
    fov: number;
    /** 0 = clear, 1 = screen fully covered by the voxel wall. */
    cover: number;
    /** How far the world is undone (0 whole, 1 gone): the old realm's before the swap, the new one's after. */
    chaos: number;
    /** 1 where the world is thrown away from the camera (coming out), 0 where it is drawn in. */
    push: number;
    /** The wormhole, on a trip through a door. */
    tunnel?: {
        amount: number;
        speed: number;
        approach: number;
        flare: number;
        roll: number;
        twist: number;
    };
    /** On a trip through a door: the old world is gone and the new not yet shown, with only the tunnel between. */
    hidden?: boolean;
    /** True once the destination should be the active realm. */
    swapped: boolean;
    done: boolean;
};

const easeIn = (t: number) => t * t * t;
const easeOut = (t: number) => 1 - (1 - t) ** 3;

const lerpPose = (a: Pose, b: Pose, t: number): Pose => ({
    position: lerp3(a.position, b.position, t),
    target: lerp3(a.target, b.target, t)
});

/** How much wider than the widest of its two ends a jump's lens goes. */
const WIDEN = 0.4;

const lensOf = ({ lens = { from: BASE_FOV, to: BASE_FOV } }: TransitionPlan) => ({
    ...lens,
    warp: Math.max(WARP_FOV, Math.max(lens.from, lens.to) + WIDEN)
});

/** The camera and screen state `elapsed` seconds into a transition. */
export const sampleTransition = (plan: TransitionPlan, elapsed: number): TransitionFrame => (plan.portal ? sampleTrip(plan, elapsed) : sampleLunge(plan, elapsed));

/** The voxel tunnel `elapsed` seconds into a trip (`out`: coming out of a place). */
export const tunnelAt = (elapsed: number, out = false): NonNullable<TransitionFrame['tunnel']> => {
    const { emptied, formed, lightOn, cut } = TRIP;
    // the tunnel forms only once the world is gone, so none of it is left to clip through
    const rise = smoothstep(emptied, formed, elapsed);
    const fall = smoothstep(cut, cut + TUNNEL_FALL, elapsed);
    const amount = rise * (1 - fall);
    const approach = smoothstep(lightOn, cut, elapsed) ** 2 * (1 - smoothstep(cut, cut + 0.5, elapsed));
    // a flash as the world is gone, and a great one as the light fills the view
    const bump = (at: number, width: number) => Math.max(0, 1 - Math.abs(elapsed - at) / width);
    const flare = Math.min(1, bump(emptied, 0.2) * 0.5 + bump(cut, 0.55));
    // the wall streams faster as the light nears; coming out, the camera falls and tumbles
    const speed = amount * (50 + 260 * smoothstep(lightOn - 0.4, cut, elapsed));
    const roll = (out ? 2.6 : 0.5) * elapsed;
    const twist = out ? 1.6 : 0.5;
    return { amount, speed, approach, flare, roll, twist };
};

/** A trip through a door: see `PORTAL_TIMING`. */
const sampleTrip = (plan: TransitionPlan, elapsed: number): TransitionFrame => {
    const { gathered, emptied, formed, cut, total, settled } = TRIP;
    const out = plan.direction === 'out';
    const swapped = elapsed >= cut;
    const done = elapsed >= total;

    const lens = lensOf(plan);
    let pose: Pose;
    let fov: number;
    if (elapsed < cut) {
        // to the door, then held there while the tunnel does the travelling
        pose = lerpPose(plan.from, plan.out, smoothstep(0, gathered, elapsed));
        fov = lens.from + (lens.warp - lens.from) * smoothstep(0.1, formed, elapsed);
    } else {
        const t = easeOut(clamp01((elapsed - cut) / (total - cut)));
        pose = lerpPose(plan.entry, plan.rest, t);
        fov = lens.warp + (lens.to - lens.warp) * t;
    }

    // the departing world flies apart, fast; the new one is made again as the light recedes
    const chaos = swapped ? 1 - smoothstep(cut, settled, elapsed) : smoothstep(0.02, emptied - 0.05, elapsed);

    return {
        pose,
        fov,
        // no wall: the world itself is what is seen to break apart
        cover: 0,
        chaos,
        push: swapped ? 0 : out ? 1 : 0,
        tunnel: tunnelAt(elapsed, out),
        hidden: elapsed >= emptied && !swapped,
        swapped,
        done
    };
};

/** The lunge, wipe and burst that every other jump is. */
const sampleLunge = (plan: TransitionPlan, elapsed: number): TransitionFrame => {
    const timing = TIMING;
    const swapAt = timing.out;
    const inStart = timing.out + timing.hold;
    const swapped = elapsed >= swapAt;
    const done = elapsed >= inStart + timing.in;

    let pose: Pose;
    let fov: number;
    const lens = lensOf(plan);
    if (!swapped) {
        const t = easeIn(clamp01(elapsed / timing.out));
        pose = lerpPose(plan.from, plan.out, t);
        fov = lens.from + (lens.warp - lens.from) * t;
    } else if (elapsed < inStart) {
        pose = plan.entry;
        fov = lens.warp;
    } else {
        const t = easeOut(clamp01((elapsed - inStart) / timing.in));
        pose = lerpPose(plan.entry, plan.rest, t);
        fov = lens.warp + (lens.to - lens.warp) * t;
    }

    const cover = swapped ? 1 - smoothstep(inStart, inStart + timing.reveal, elapsed) : smoothstep(timing.coverStart, timing.out, elapsed);

    return { pose, fov, cover, chaos: 0, push: 0, swapped, done };
};
