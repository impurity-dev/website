/**
 * The kart course in the back hall: a figure of eight, with a bridge where it crosses itself
 * (owner, 2026-12-14). A smooth closed curve walked by how far round it a kart is (1 is one lap),
 * with a lane either side of its middle and a height that rises along a ramp, runs level over the
 * bridge, and falls again. Pure geometry in the room's measures (x across, z in); the floor of the
 * pit is the room's to give.
 */
/** Half the hall's width (the room's `HALL.half`): the course's own limits are measured from it. */
export const HALL_HALF = 30;

export type Pt = readonly [x: number, z: number];

/** How wide the lane is, kerb to kerb. */
export const WIDTH = 6.5;

/** The crossing: where the two ways meet, and how far the course reaches along the hall and across it. */
export const FIGURE = { z: 107.5, along: 38, across: 19 } as const;

/** The bridge: how high its deck lies over the floor, how far it is level, and how long each ramp. */
export const BRIDGE = { height: 8.8, flat: 14, ramp: 42 } as const;

const STEPS = 720;

/** A place on the curve at `t`: a Gerono lemniscate, with a small second harmonic to bend its lobes. */
const curve = (t: number): Pt => [FIGURE.across * Math.sin(2 * t) + 1.4 * Math.sin(3 * t), FIGURE.z + FIGURE.along * Math.cos(t)];

/** Where the curve is at `p` laps: the near end of the course (a straight running across) at 0. */
const at = (p: number): Pt => curve(Math.PI + p * Math.PI * 2);

const sampled = () => {
    const pts: Pt[] = [];
    for (let i = 0; i < STEPS; i++) pts.push(at(i / STEPS));
    const arc = [0];
    for (let i = 1; i <= STEPS; i++) {
        const [a, b] = [pts[i - 1], pts[i % STEPS]];
        arc.push(arc[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
    }
    return { pts, arc, length: arc[STEPS] };
};

const SAMPLES = sampled();

/** The length of one lap, down the middle. */
export const LAP_LENGTH = SAMPLES.length;
/** The samples down the middle, in order, for what is drawn along it. */
export const MIDDLE: readonly Pt[] = SAMPLES.pts;

/** How far along the lap (0..1, by distance) the crossing is passed on the bridge. */
const BRIDGE_AT = SAMPLES.arc[Math.round(STEPS * 0.25)] / LAP_LENGTH;

/** Where the middle of the course is `progress` laps round (any number: it wraps), and which way it runs. */
export const middleAt = (progress: number): { at: Pt; forward: Pt } => {
    const d = (((progress % 1) + 1) % 1) * LAP_LENGTH;
    let lo = 0;
    let hi = STEPS;
    while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (SAMPLES.arc[mid] <= d) lo = mid;
        else hi = mid;
    }
    const [a, b] = [SAMPLES.pts[lo], SAMPLES.pts[(lo + 1) % STEPS]];
    const span = SAMPLES.arc[lo + 1] - SAMPLES.arc[lo] || 1;
    const t = (d - SAMPLES.arc[lo]) / span;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return {
        at: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t],
        forward: [(b[0] - a[0]) / len, (b[1] - a[1]) / len]
    };
};

/** A place on the course: `lane` runs from -1 to 1 across it (a third of the width each way at most). */
export const courseAt = (progress: number, lane = 0): { at: Pt; forward: Pt } => {
    const { at, forward } = middleAt(progress);
    const off = lane * WIDTH * 0.3;
    // to the right of the way it runs
    return { at: [at[0] + forward[1] * off, at[1] - forward[0] * off], forward };
};

/** How high the deck lies over the floor, `progress` laps round: the bridge, its ramps, or the ground. */
export const heightAt = (progress: number): number => {
    const lap = (((progress % 1) + 1) % 1) * LAP_LENGTH;
    const from = Math.abs(lap - BRIDGE_AT * LAP_LENGTH);
    const away = Math.min(from, LAP_LENGTH - from);
    const k = Math.min(1, Math.max(0, (BRIDGE.flat / 2 + BRIDGE.ramp - away) / BRIDGE.ramp));
    return BRIDGE.height * (k * k * (3 - 2 * k));
};

/** How steeply the deck climbs along the way it runs (rise over run). */
export const slopeAt = (progress: number): number => {
    const e = 1 / LAP_LENGTH;
    return (heightAt(progress + e) - heightAt(progress - e)) / 2;
};

/** How far a point of the floor is from the middle of the course, either way over it. */
export const awayFrom = (x: number, z: number) => {
    let best = Infinity;
    for (const [px, pz] of SAMPLES.pts) best = Math.min(best, Math.hypot(x - px, z - pz));
    return best;
};

/** How far a point of the floor is from the road that lies on the ground (under the bridge: the one road), and how far along it. */
export const nearestGround = (x: number, z: number) => {
    let best = Infinity;
    let at = 0;
    SAMPLES.pts.forEach(([px, pz], i) => {
        if (heightAt(i / STEPS) > 0.5) return;
        const d = Math.hypot(x - px, z - pz);
        if (d < best) [best, at] = [d, i];
    });
    return { away: best, sample: at };
};

/** How far a point of the floor is from the raised part of the course (over a body's height, or a step of it). */
export const awayFromBridge = (x: number, z: number, over = 1) => {
    let best = Infinity;
    SAMPLES.pts.forEach(([px, pz], i) => {
        if (heightAt(i / STEPS) > over) best = Math.min(best, Math.hypot(x - px, z - pz));
    });
    return best;
};

/** The way from a point toward the nearest of the course's middle: where a spectator looks. */
const towardCourse = (x: number, z: number): Pt => {
    let best: Pt = SAMPLES.pts[0];
    for (const p of SAMPLES.pts) if (Math.hypot(x - p[0], z - p[1]) < Math.hypot(x - best[0], z - best[1])) best = p;
    const len = Math.hypot(best[0] - x, best[1] - z) || 1;
    return [(best[0] - x) / len, (best[1] - z) / len];
};

/**
 * Where the crowd stands (on the floor of the pit, never on the lane or under the bridge): a row
 * along each wall, and a scatter of the infield, all turned toward the nearest of the course.
 */
export const SPECTATORS: readonly { at: Pt; faces: Pt }[] = (() => {
    const out: { at: Pt; faces: Pt }[] = [];
    const wall = (x: number, z: number, faces: Pt) => out.push({ at: [x, z], faces });
    for (let z = 72; z < 150; z += 9) wall(-HALL_HALF + 1.7, z, [1, 0]);
    for (let z = 84; z < 150; z += 8.5) wall(HALL_HALF - 1.4, z, [-1, 0]);
    for (const x of [-8, 0, 8]) wall(x, 150.8, [0, -1]);
    const infield: Pt[] = [];
    for (let x = -24; x <= 24; x += 4) for (let z = 72; z <= 148; z += 4) if (awayFrom(x, z) >= WIDTH / 2 + 2.6) infield.push([x, z]);
    const step = Math.max(1, Math.floor(infield.length / 9));
    infield.filter((_, i) => i % step === 0).forEach(([x, z]) => wall(x, z, towardCourse(x, z)));
    return out;
})();
