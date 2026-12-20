/**
 * Behind the shutter, and down (owner, 2026-12-17). The shutter is smashed by something flying
 * into it; you run down the alley behind it; the floor drops away ahead of you, and you teeter
 * on its edge, then fall. Falling, three times you land on something (a slab of the street, a
 * girder, a block of a building), run up it, fight what is on it, and leap for a green portal
 * that is not yours to reach; the last leap is not needed, for the portal opens under you before
 * you have fallen far. All on the clock of the beat `fall`. Pure: the clock in, where the feet
 * are and where the eyes look (the street's grid, `[u, y, s]`), and what the body is doing.
 */
import type { Vec3Tuple } from '#lib/engine/math/math';
import { GATE, STREET_FEET } from '#lib/visit/street/layout';
import { clamp01, smooth } from '#lib/engine/math/ease';

/** How fast the fall settles to (units a second), how fast it gets there, and its drift toward the maw. */
const SPEED = { fall: 12, g: 12, drift: 2 } as const;

/**
 * The alley: from just inside the broken shutter to its end. You run to `stop`; the floor beyond
 * `edge` goes first, from the far end in toward you (`front` units a second, from `drop`
 * seconds in); the floor under you goes at `last`. The teeter is the time between your stopping
 * and the fall (`FALL_START`).
 */
export const ALLEY = {
    from: GATE.s - 1.5,
    stop: GATE.s - 32,
    edge: GATE.s - 37,
    end: GATE.s - 50,
    half: 7,
    high: 11,
    run: 3.2,
    drop: 1.5,
    last: 4.9,
    /** How fast the drop sweeps (units a second): in from the far end, then from the edge back toward the shutter. */
    frontFar: 10,
    frontNear: 30
} as const;

/** Seconds into the beat that you go over the edge and the three parts of the fall begin. */
export const FALL_START = 5.4;

/**
 * One part of the fall: you fall `air` seconds onto the platform, run up it (`run`), hold its top
 * `hold` seconds (the fight), and leap `jump` seconds off it for the portal.
 */
export const PART = { air: 1.2, run: 1.4, hold: 3.4, jump: 1.0 } as const;
export const LEG_SECONDS = PART.air + PART.run + PART.hold + PART.jump;

/** The platform: how long it is along the way, how steeply it rises, and how fast it falls (the eyes fall faster, and catch it). */
export const PLATFORM = { length: 14, slope: 0.5, speed: 4, ahead: 6, width: 8 } as const;

/** The portals you leap for: how far ahead and below the leap they open, and how fast they sink away. */
export const FRIENDLY = { ahead: 22, below: 12, sink: 9, before: 0.7, after: 0.9 } as const;

/** Seconds from the start of the beat that the three parts are done. */
export const PLUNGE_SECONDS = FALL_START + 3 * LEG_SECONDS;

export type Phase = 'alley' | 'teeter' | 'air' | 'run' | 'hold' | 'jump' | 'free';

/** How far the feet have fallen `t` seconds after leaving rest. */
const fallen = (t: number) => {
    const fast = SPEED.fall / SPEED.g;
    if (t <= fast) return 0.5 * SPEED.g * t * t;
    return 0.5 * SPEED.g * fast * fast + SPEED.fall * (t - fast);
};

/** Where one part begins, and where its platform's low end is. */
type Leg = {
    start: number;
    /** The way it runs, `[across, along]` on the grid (a unit vector). */
    dir: readonly [number, number];
    feet: Vec3Tuple;
    /** The platform's low end where you land on it: `[u, y, s]` of its surface. */
    low: Vec3Tuple;
};

/** The platform's surface under the eyes' feet: `rise` up the slope from its low end, `t` into the leg. */
const surfaceY = (leg: Leg, t: number, along: number) => leg.low[1] - PLATFORM.speed * (t - PART.air) + PLATFORM.slope * along;

/** The feet stand this far over what they are on (`STREET_FEET` over the street's floor). */
const LIFT = 1.1;

/** Where the feet are `t` seconds into a part, and what they are doing. */
const partAt = (leg: Leg, index: number, t: number): { feet: Vec3Tuple; phase: Phase } => {
    const [u0, y0, s0] = leg.feet;
    const [uLow, , sLow] = leg.low;
    const [du, ds] = leg.dir;
    const { air, run, hold, jump } = PART;
    const top = PLATFORM.length;
    /** The feet `along` the way from the platform's low end. */
    const on = (along: number, y: number): Vec3Tuple => [uLow + du * along, y, sLow + ds * along];
    if (t < air) {
        const k = smooth(t / air);
        const down = index === 0 ? fallen(t) : SPEED.fall * t;
        return { feet: [u0 + (uLow - u0) * k, y0 - down, s0 + (sLow - s0) * k], phase: 'air' };
    }
    if (t < air + run) {
        const along = top * smooth((t - air) / run);
        return { feet: on(along, surfaceY(leg, t, along) + LIFT), phase: 'run' };
    }
    if (t < air + run + hold) {
        return { feet: on(top, surfaceY(leg, t, top) + LIFT), phase: 'hold' };
    }
    // the leap: out and up, then down, the fall gathering to its speed again
    const t0 = air + run + hold;
    const u = clamp01((t - t0) / jump);
    const y1 = surfaceY(leg, t0, top) + LIFT;
    const e = u * u * (3 - 2 * u);
    const sink = PLATFORM.speed * (t - t0) + 0.5 * (SPEED.fall - PLATFORM.speed) * jump * u * u;
    const out = top + 9 * jump * (u - 0.5 * u * u) * (1 - 0.3 * e);
    return { feet: on(out, y1 - sink + 3.2 * 4 * u * (1 - u)), phase: 'jump' };
};

/** The way each platform runs, `[across, along]`: out to one side, back the other, out again, so the fall stays in the chasm. */
export const LEG_DIRS: readonly (readonly [number, number])[] = [
    [1, 0],
    [-1, 0],
    [1, 0]
];

/** Where the feet are on the edge, `t` seconds in: rocking forward and back, and then, as the floor goes, forward. */
const teeterFeet = (t: number): Vec3Tuple => {
    const u = clamp01((t - ALLEY.run) / (FALL_START - ALLEY.run));
    const rock = Math.sin(u * Math.PI * 3.2) * 0.9 * (1 - u * 0.4);
    const lurch = smooth((u - 0.8) / 0.2) * 2.6;
    return [0, STREET_FEET, ALLEY.stop - rock - lurch];
};

/** Every part's start, one from the last part's end. */
const LEGS: readonly Leg[] = (() => {
    const legs: Leg[] = [];
    let feet: Vec3Tuple = teeterFeet(FALL_START);
    for (let i = 0; i < 3; i++) {
        const down = i === 0 ? fallen(PART.air) : SPEED.fall * PART.air;
        const dir = LEG_DIRS[i];
        const low: Vec3Tuple = [feet[0] + dir[0] * PLATFORM.ahead, feet[1] - down - LIFT, feet[2] + dir[1] * PLATFORM.ahead];
        const leg: Leg = { start: FALL_START + i * LEG_SECONDS, dir, feet, low };
        legs.push(leg);
        feet = partAt(leg, i, LEG_SECONDS).feet;
    }
    return legs;
})();

/** The platform of part `i`: where its low end lies, and where it begins to fall from, in `[u, y, s]`. */
export const platformOf = (i: number): { low: Vec3Tuple; start: number } => ({
    low: LEGS[i].low,
    start: LEGS[i].start
});

/** Where the platform of part `i`'s low end is, `t` seconds into the beat (it falls at `PLATFORM.speed`). */
export const platformAt = (i: number, t: number): Vec3Tuple => {
    const leg = LEGS[i];
    return [leg.low[0], leg.low[1] - PLATFORM.speed * (t - leg.start - PART.air), leg.low[2]];
};

/** The moment in the beat that part `i`'s fight begins (you are at the top of its platform). */
export const holdAt = (i: number) => FALL_START + i * LEG_SECONDS + PART.air + PART.run;

/** Where the friendly portal of part `i` is, `t` seconds into the beat (nothing when not there). */
export const friendlyAt = (i: number, t: number): { at: Vec3Tuple; open: number } | undefined => {
    const leg = LEGS[i];
    const t0 = leg.start + PART.air + PART.run + PART.hold;
    const from = t0 - FRIENDLY.before;
    const to = t0 + PART.jump + FRIENDLY.after;
    if (t < from || t > to) return undefined;
    const [u, y, s] = partAt(leg, i, PART.air + PART.run + PART.hold).feet;
    const open = Math.min(smooth((t - from) / 0.4), 1 - smooth((t - to + 0.4) / 0.4));
    return {
        at: [u + leg.dir[0] * FRIENDLY.ahead, y - FRIENDLY.below - FRIENDLY.sink * (t - from), s + leg.dir[1] * FRIENDLY.ahead],
        open
    };
};

/** Where the feet are `t` seconds into the beat (and on into `through`), `[u, y, s]`, and what the body does. */
export const plungeFeet = (t: number): { feet: Vec3Tuple; phase: Phase } => {
    if (t < ALLEY.run) {
        const k = t / ALLEY.run;
        // off at a run, the stride shortening as the edge comes
        const along = 1 - (1 - k) * (1 - k);
        return {
            feet: [0, STREET_FEET, ALLEY.from + (ALLEY.stop - ALLEY.from) * along],
            phase: 'alley'
        };
    }
    if (t < FALL_START) return { feet: teeterFeet(t), phase: 'teeter' };
    const i = Math.min(2, Math.floor((t - FALL_START) / LEG_SECONDS));
    const leg = LEGS[i];
    if (t < FALL_START + 3 * LEG_SECONDS) return partAt(leg, i, t - leg.start);
    // done with the parts: falling on, drifting toward the maw
    const end = partAt(LEGS[2], 2, LEG_SECONDS).feet;
    const on = t - PLUNGE_SECONDS;
    return {
        feet: [end[0], end[1] - SPEED.fall * on, end[2] - SPEED.drift * on],
        phase: 'free'
    };
};

/**
 * Which way the eyes look, `t` seconds in, as a point `[u, y, s]` of the grid: down the alley and
 * then down into the gap; in the air at the platform coming up; up the platform; level at what
 * stands on it; after the portal, down and ahead.
 */
export const plungeLook = (t: number, eyes: Vec3Tuple): Vec3Tuple => {
    const [u, y, s] = eyes;
    if (t < ALLEY.run) {
        // down the alley, the head going down as the floor ahead goes
        const gone = smooth((t - ALLEY.drop) / 1.2);
        return [u, y - 1 - 7 * gone, s - 30];
    }
    if (t < FALL_START) {
        const k = smooth((t - ALLEY.run) / 1.2);
        return [u, y - 8 - 20 * k, s - 28 + 14 * k];
    }
    const i = Math.min(2, Math.floor((t - FALL_START) / LEG_SECONDS));
    const leg = LEGS[i];
    const local = t - leg.start;
    const { air, run, hold } = PART;
    const [du, ds] = leg.dir;
    const ahead = (far: number, dy: number, [a, b]: readonly [number, number] = [du, ds]): Vec3Tuple => [u + a * far, y + dy, s + b * far];
    const mix = (p: Vec3Tuple, q: Vec3Tuple, k: number): Vec3Tuple => [0, 1, 2].map((n) => p[n] + (q[n] - p[n]) * k) as Vec3Tuple;
    const raw = (): Vec3Tuple => {
        if (local < air) {
            // the platform below and ahead, coming up
            const k = smooth(local / air);
            return ahead(14 + 8 * k, -12 + 6 * k);
        }
        if (local < air + run) {
            const k = smooth((local - air) / run);
            return ahead(30, -4 + 6 * k);
        }
        if (local < air + run + hold) return ahead(34, 0.5);
        // the leap: ahead and down toward its portal
        const portal = friendlyAt(i, t);
        const there = portal ? ([...portal.at] as Vec3Tuple) : ahead(20, -12);
        return mix(ahead(34, 0.5), there, smooth((local - air - run - hold) / 0.5));
    };
    // coming into a part, the head comes round from where it was looking as the last ended
    const came = 0.7;
    if (local < came) {
        const from: Vec3Tuple = i === 0 ? [u, y - 28, s - 14] : ahead(20, -12, LEG_DIRS[i - 1]);
        return mix(from, raw(), smooth(local / came));
    }
    return raw();
};

/** How the head rolls, `t` seconds in (radians): rocking on the edge, the roll dying away as it goes. */
export const plungeRoll = (t: number): number => {
    if (t < ALLEY.run || t >= FALL_START) return 0;
    const u = (t - ALLEY.run) / (FALL_START - ALLEY.run);
    return Math.sin(u * Math.PI * 3.2) * 0.07 * (1 - 0.5 * u);
};

/** What the legs and arms do, `t` seconds in: nothing while running, the move that fits the rest. */
export const plungeMove = (t: number): 'fall' | 'climb' | 'leap' | 'drop' | undefined => {
    const { phase } = plungeFeet(t);
    if (phase === 'alley' || phase === 'teeter') return undefined;
    if (phase === 'run' || phase === 'hold') return 'climb';
    if (phase === 'jump') return 'leap';
    return 'fall';
};
