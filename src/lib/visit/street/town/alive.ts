/**
 * The street coming alive (TUTORIAL 16.1, owner 2026-12-05): there is no separate sea. The
 * Watcher is looking, and the city's own voxels come alive under its eye, from FOUR NINES (the eye's
 * all along) outward: the ground heaves and rolls like a sea, each building meets its fate by
 * its seed (it decays, cubes coming loose and falling; it grows tentacles; or it twists), and
 * everything turns red. Behind you as you run, the street falls away a stretch at a time; at its
 * shut end the shutter gives way, the building behind it goes, and the street ends in a sheer
 * drop into the turning city. Pure; the `town` shader mirrors the numbers (`chunks/alive.wgsl`,
 * a test keeps them equal).
 */
import type { Mood } from '#lib/engine/effects/turn';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { ARCADE, ARCADE_ROOM, AXIS, FLOOR, GATE, HALF, RAIL, streetPoint, WIDER } from '#lib/visit/street/layout';
import { ALLEY } from '#lib/visit/street/plunge/plunge';
import { CHASE_EDGE, LEGS } from '#lib/visit/street/ways/street-chase';
import { ARCHES, GANTRY, QUARTER, ROW } from './quarter';
import { ESCAPE, ROOFS, SHED, SPREAD } from '#lib/visit/street/buildings/roofs';
import { TRAIN } from '#lib/visit/street/ways/train';
import { GREAT } from '#lib/visit/street/plunge/mouth';

/** Along the street, just past the station (its canopy over the line ends a little short of it). */
const STATION_CLEAR = RAIL.s + TRAIN.half + 11.75;

/** How the city wakes: from FOUR NINES' front, down the street at `speed`, red over `ramp` seconds. */
export const ALIVE = {
    from: ARCADE.s,
    speed: 12,
    ramp: 3,
    /** Where the red begins, `[along, across, up]`: the mouth that bursts out over the arcade's doors, from which it ripples out in every direction (`aliveCrest`). */
    mouth: [286, 0, 22],
    /** How high the ground heaves once it is alive. */
    heave: 0.9,
    /** What counts as ground: inside the street's walls and under this. */
    low: FLOOR + 9,
    /** A decaying building: the share of its cubes that dissolve, over how many seconds. */
    loose: 0.35,
    decay: 10,
    /** Seconds each of them takes to go. */
    dissolve: 1.6
} as const;

/**
 * The ways behind the row run close between walls: there the buildings sway only this much of
 * their reach, so nothing comes into your face. Across (`u0` to `u1`) and along (`s0` to `s1`).
 */
export const WAYS = {
    u0: -58 - WIDER,
    u1: -11 - WIDER,
    s0: 36,
    s1: 80,
    sway: 0.1
} as const;

/** What happens to a building as the city comes alive under it. */
export type Fate = 'decay' | 'tentacles' | 'twist';

/** Mirrored in the shader as `fateOf`: the same seed always meets the same end. */
export const FATE_SALT = 61.73;
const fract = (v: number) => v - Math.floor(v);
/** A building's fate, from its seed: four in ten decay, three grow tentacles, three twist. */
export const fateOf = (seed: number): Fate => {
    const h = fract(seed * FATE_SALT);
    return h < 0.4 ? 'decay' : h < 0.7 ? 'tentacles' : 'twist';
};

/** Seconds after the city wakes (`seen`) that it is alive at `s` along the street. */
export const aliveAt = (s: number) => Math.max(0, ALIVE.from - s) / ALIVE.speed;

/**
 * The street falling away behind you, a stretch at a time: the first as the city wakes, before
 * your eyes; each after as you leave it, from its far end toward you. A stretch's top is the end
 * nearer FOUR NINES. It collapses in square `slab`s: each is reached `speed` units a second, waits a
 * moment of its own (`jitter`), and lets go higher up later (`rise` seconds a unit), flickers
 * `warn` seconds where it stands, then drops straight down under `g`, gone `gone` seconds after.
 * Straight down, and never a lower cube after a higher one: so nothing passes through anything.
 */
export const FALL = {
    speed: 40,
    slab: 3,
    jitter: 0.5,
    rise: 0.035,
    warn: 0.25,
    g: 70,
    gone: 1.6,
    /** (owner, 2026-12-10: more violent) yanked down this fast at once, tumbling as it goes */
    yank: 8
} as const;

/**
 * The buildings beside a stretch come down with it: out as far as `out`, either side of the
 * street, but on the left only past `left` along it (nearer the station the chase runs through
 * and behind that row).
 */
export const COLLAPSE = { out: HALF + 20, left: WAYS.s1 } as const;

/** The middle of the slab `v` is in. */
export const slabOf = (v: number) => (Math.floor(v / FALL.slab) + 0.5) * FALL.slab;

/** Whether the slab at `u` across and `s` along (their middles) falls with its stretch. */
export const collapses = (u: number, s: number) => Math.abs(u) < HALF - 0.1 || (Math.abs(u) < COLLAPSE.out && (u > 0 || s >= COLLAPSE.left));

/**
 * Seconds after a stretch with `top` begins that a cube at height `y` in the slab `s` along lets
 * go (and starts to flicker); `jitter` is the slab's own number, 0 to 1.
 */
export const releaseAt = (top: number, s: number, y: number, jitter: number) => (top - slabOf(s)) / FALL.speed + jitter * FALL.jitter + Math.max(0, y - FLOOR) * FALL.rise;

/** How far down a cube is, `t` seconds after it let go. */
export const droppedBy = (t: number) => (t <= FALL.warn ? 0 : FALL.yank * (t - FALL.warn) + 0.5 * FALL.g * (t - FALL.warn) ** 2);

/**
 * The glitch of people, the pack, the mouths and the torn city is one pulse climbing them
 * (`chunks/wave.wgsl`): one every `every` seconds, taking `run` to climb, `reach` how far it leans
 * the cubes it passes. Smooth: nothing beats, blinks or tears.
 */
export const WAVE = { every: 8, run: 5, reach: 0.5 } as const;
/** The most a surface may change in brightness a second (no strobing). */
export const FLICKER_MOST = 3;

/** How hard the city's wave runs as it breaks (`tearOf`). */
export const TEAR = {
    /** With all the signal the city can take lost, how many times as strong it runs. */
    strained: 2.2
} as const;

/** How hard the picture tears (0: not; 1: as the city breaks), with `lost` of your signal gone (0 to 1). */
export const tearOf = (tearing: boolean, lost: number) => (tearing ? 1 + (TEAR.strained - 1) * Math.max(0, Math.min(1, lost)) : 0);

/**
 * The shutter, as it gives way: its slats (a cube's depth at `s0` to `s1`, `half` either side,
 * `high` over the floor) come off in strips, tip back, and fall all the way into the Watcher’s mouth
 * (`void.ts`), `gone` seconds after they let go.
 */
export const SHUTTER = {
    s0: GATE.s - 0.75,
    s1: GATE.s,
    half: GATE.shutter.half,
    high: GATE.shutter.high,
    strip: 1.5,
    gone: 4.5,
    /**
     * Seconds it holds while the one that smashes it flies in, and the building waits after it: not
     * until you have run the alley behind it (`ALLEY`) and the floor under you goes. Its clock
     * stops at `cap` while you wait to go in, and runs on with the fall's.
     */
    hold: 1.1,
    cap: 6.1,
    after: Number((6.1 + ALLEY.last + 0.3 - 1.1).toFixed(2))
} as const;

/**
 * The alley behind the shutter (`breach.ts`, `plunge.ts`): its floor, as the shader knows it. The
 * floor beyond `edge` goes first, from the far end in (`frontFar`), from `drop` seconds into the
 * fall; the rest, from the edge back, at `last` (`frontNear`); cubes under `floor` over the floor.
 */
export const BREACH = {
    s0: ALLEY.from - 1,
    end: ALLEY.end,
    edge: ALLEY.edge,
    half: ALLEY.half,
    floor: 0.5,
    drop: ALLEY.drop,
    last: ALLEY.last,
    frontFar: ALLEY.frontFar,
    frontNear: ALLEY.frontNear
} as const;

/** Where each stretch runs, `[foot, top]` along the street, and the beat it goes at. */
export const STRETCHES: readonly { foot: number; top: number; at: string }[] = [
    // the first while you are still turned to FOUR NINES, watching it wake (its clock is the city's)
    { foot: LEGS[0].from[1] + 6, top: ARCADE.s - 1.5, at: 'seen' },
    { foot: LEGS[1].from[1] + 6, top: LEGS[0].from[1] + 6, at: LEGS[1].id },
    { foot: LEGS[2].from[1] + 6, top: LEGS[1].from[1] + 6, at: LEGS[2].id },
    // once you are off the street, all of it but the station, which you come back down through
    { foot: STATION_CLEAR, top: LEGS[2].from[1] + 6, at: 'chase6' },
    { foot: CHASE_EDGE[1] + 5, top: STATION_CLEAR, at: 'cliff' }
];

/**
 * The viaduct over the arches behind the street gives way as the train comes out over it (leg
 * 6): all of it, deck, rails, piers and the bars in them, from just short of the tunnel's mouth
 * to the far wall, glitching out from `after` seconds into the wreck, sweeping out at `speed`,
 * each cube gone in `gone`: all of it before the car tips (`WRECK.arrive`), so it comes down
 * through nothing.
 */
export const SPAN = {
    u0: QUARTER.u0,
    u1: -29 - WIDER,
    half: ARCHES.half,
    after: 0.4,
    speed: 120,
    gone: 0.6
} as const;

/**
 * The cliff behind the shutter: past `near` the building at the shut end gives way (down to
 * `back`, it falls), and beyond it the city sinks into a chasm as far as `far`, `half` either
 * side, each block to its own depth.
 */
export const CLIFF = {
    near: GATE.s + 6,
    back: GATE.s - GATE.deep,
    far: GATE.s - GATE.deep - 40,
    /** Seconds on the shutter's clock that the city beyond begins to sink: as you fall. */
    at: 6.1 + ALLEY.last + 0.3,
    half: 100,
    sink: 6,
    depth: [160, 320]
} as const;

/**
 * The pit the quarter becomes once you are up on its roofs (leg 5): its ground and everything low
 * on it (the shotengai, the yard, the arches' floor) is sucked down into the dark, from `middle` outward
 * at `speed`. Each cube flickers `warn` seconds, then is yanked down (`yank` at once, `g` after),
 * drawn in toward the middle and wound round it (`wind`), tumbling, and is gone in `gone`; a
 * higher one goes later (`rise` a unit), each slab on its own moment (`jitter`). Only what is
 * under `high`, inside the quarter's walls (`u0` to `u1`, `s0` to `s1`).
 */
export const PIT = {
    u0: QUARTER.u0 + 0.5,
    u1: ROW.u0 - 0.5,
    s0: QUARTER.s0 - 1,
    s1: QUARTER.s1 - 1.5,
    high: FLOOR + 22,
    middle: { u: -58 - WIDER, s: 56 + SPREAD / 2 },
    speed: 16,
    warn: 0.3,
    yank: 8,
    g: 70,
    gone: 1.8,
    rise: 0.02,
    jitter: 0.4,
    wind: 3
} as const;

/**
 * Whether the eyes at `u` across, `s` along are over the second roof (`ROOFS.next`) or beyond the gap to the third: you have
 * left the first roof's still air, and the quarter wakes (plan 07).
 */
export const landedOnSecond = (u: number, s: number) => u > ROOFS.next.u0 + 1 || s < ROOFS.edge.s1 + 1;

/** Whether nothing moves because of the mouth yet: on the climb, and on the first roof until the pit has begun (`pit`, seconds since it did). */
export const quietAt = (beat: string | undefined, pit: number | undefined) => beat === 'chase4' || (beat === 'chase5' && pit === undefined);

/**
 * What the pit leaves: the three buildings you are on (the climbed one with its fire escape and
 * pipe), the shed, and the steel stair up the backs of the buildings by the line, with them;
 * `[u0, u1, s0, s1]`, a little wide.
 */
export const KEPT: readonly (readonly [number, number, number, number])[] = [
    [ROOFS.climbed.u0 - ESCAPE.deep - 1.5, ROOFS.climbed.u1 + 1, ROOFS.climbed.s0 - 1.5, ROOFS.climbed.s1 + 1],
    [ROOFS.next.u0 - 1, ROOFS.next.u1 + 1, ROOFS.next.s0 - 1, ROOFS.next.s1 + 1],
    [ROOFS.edge.u0 - 1, ROOFS.edge.u1 + 1, ROOFS.edge.s0 - 1, ROOFS.edge.s1 + 1],
    [SHED.u0 - 1, SHED.u1 + 1, SHED.s0 - 1, SHED.s1 + 1],
    [GANTRY.foot[0] - 3.5, ROW.u0, GANTRY.foot[1] - 4.6, GANTRY.foot[1] + 4]
];

/**
 * The ledge along the arches that the ways down off the roofs run on (leg 6): it holds until you
 * have left it (leg 7), then goes from its far end, by the roofs, toward the line.
 */
export const LEDGE = { u0: ROOFS.edge.u1, u1: PIT.u1, s0: 35.6, s1: 41.5 } as const;

/** Whether a cube resting at `u` across, `y` up and `s` along goes into the pit (on the ledge: last). */
export const inPit = (u: number, y: number, s: number) =>
    u > PIT.u0 &&
    u < PIT.u1 &&
    s > PIT.s0 &&
    s < PIT.s1 &&
    y < PIT.high &&
    // the viaduct and its arches: the train takes those
    !(Math.abs(s - RAIL.s) < SPAN.half + 0.1 && y > FLOOR) &&
    !KEPT.some(([u0, u1, s0, s1]) => u > u0 && u < u1 && s > s0 && s < s1);

export const onLedge = (u: number, s: number) => u > LEDGE.u0 && u < LEDGE.u1 && s > LEDGE.s0 && s < LEDGE.s1;

/**
 * Seconds after the pit opens (or, on the ledge, after it goes) that a cube at `u`, `y`, `s`
 * lets go and starts to flicker; `jitter` is its slab's own number, 0 to 1.
 */
export const suckedAt = (u: number, y: number, s: number, jitter: number) =>
    (onLedge(u, s) ? (u - LEDGE.u0) / PIT.speed : Math.hypot(u - PIT.middle.u, s - PIT.middle.s) / PIT.speed) + jitter * PIT.jitter + Math.max(0, y - FLOOR) * PIT.rise;

/** How far down a cube sucked into the pit is, `t` seconds after it let go. */
export const suckedBy = (t: number) => {
    const k = t - PIT.warn;
    return k <= 0 ? 0 : PIT.yank * k + 0.5 * PIT.g * k * k;
};

/** Where nothing of the city's sea is drawn under the street: it stands over the dark. */
export const HOLE = {
    s0: GREAT.at[2] - GREAT.radius * 1.2,
    // past the arcade's back, the track hall's pit under the sea's level, which is as wide as the hall
    s1: ARCADE_ROOM.s + ARCADE_ROOM.deep + 6,
    half: Math.max(CLIFF.half, ARCADE_ROOM.hall.half + 4)
} as const;

/** A clock this far on: whatever was going to happen has. */
export const LONG_AGO = 1000;

/** The beats before the city wakes. */
const ASLEEP = ['ride', 'platform', 'roam', 'arcade', 'leave', 'stare', 'stir', 'notice'];

/** The order of the beats from the city waking, for what a world built late finds done. */
const AWAKE = ['seen', 'turned', ...LEGS.map((l) => l.id), 'cliff', 'fall', 'through'];

/**
 * How long ago something that begins at beat `from` began, at `beat` with the world `mood`:
 * not yet (`undefined`), just now (0), or long ago. Once the opening is over (or never ran)
 * in an angry world, all of it has happened; calm, none of it.
 */
export const since = (from: string, beat: string | undefined, mood: Mood): number | undefined => {
    if (beat === undefined) return mood === 'calm' ? undefined : LONG_AGO;
    if (ASLEEP.includes(beat)) return undefined;
    const [now, then] = [AWAKE.indexOf(beat), AWAKE.indexOf(from)];
    if (now < 0 || now < then) return now < 0 ? LONG_AGO : undefined;
    return now === then ? 0 : LONG_AGO;
};

/** The street's line, for the shader: where `s` is 0 (x, z), and which way it runs (x, z). */
export const streetLine = (): [number, number, number, number] => {
    const [x, , z] = streetPoint(0, 0, 0);
    return [x, z, AXIS[0], AXIS[1]];
};

/** The patch of the city's sea not drawn under the street: its middle, which way, how far along and across. */
export const hole = (): {
    at: Vec3Tuple;
    axis: [number, number];
    along: number;
    across: number;
} => ({
    at: streetPoint((HOLE.s0 + HOLE.s1) / 2, 0, FLOOR),
    axis: AXIS,
    along: (HOLE.s1 - HOLE.s0) / 2,
    across: HOLE.half
});

/** The street's half width, for the shader's own idea of what is inside its walls. */
export const STREET_HALF = HALF;
