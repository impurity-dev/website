/**
 * The street coming alive (TUTORIAL 16.1, owner 2026-12-05): there is no separate sea. The
 * Watcher is looking, and the city's own voxels come alive under its eye, from UPTIME (the eye's
 * all along) outward: the ground heaves and rolls like a sea, each building meets its fate by
 * its seed (it decays, cubes coming loose and falling; it grows tentacles; or it twists), and
 * everything turns red. Behind you as you run, the street falls away a stretch at a time; at its
 * shut end the shutter gives way, the building behind it goes, and the street ends in a sheer
 * drop into the turning city. Pure; the `town` shader mirrors the numbers (`chunks/alive.wgsl`,
 * a test keeps them equal).
 */
import type { Mood } from '$lib/engine/effects/turn';
import type { Vec3Tuple } from '$lib/engine/shared/math';
import { ARCADE, AXIS, FLOOR, GATE, HALF, RAIL, streetPoint, WIDER } from './layout';
import { CHASE_EDGE, LEGS } from './chase';
import { ARCHES, QUARTER } from './quarter';
import { TRAIN } from './train';
import { VOID } from './void';

/** Along the street, just past the station (its canopy over the line ends a little short of it). */
const STATION_CLEAR = RAIL.s + TRAIN.half + 11.75;

/** How the city wakes: from UPTIME's front, down the street at `speed`, red over `ramp` seconds. */
export const ALIVE = {
	from: ARCADE.s,
	speed: 12,
	ramp: 3,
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
 * nearer UPTIME. It collapses in square `slab`s: each is reached `speed` units a second, waits a
 * moment of its own (`jitter`), and lets go higher up later (`rise` seconds a unit), flickers
 * `warn` seconds where it stands, then drops straight down under `g`, gone `gone` seconds after.
 * Straight down, and never a lower cube after a higher one: so nothing passes through anything.
 */
export const FALL = {
	speed: 30,
	slab: 3,
	jitter: 0.5,
	rise: 0.035,
	warn: 0.45,
	g: 30,
	gone: 2.2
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
export const collapses = (u: number, s: number) =>
	Math.abs(u) < HALF - 0.1 || (Math.abs(u) < COLLAPSE.out && (u > 0 || s >= COLLAPSE.left));

/**
 * Seconds after a stretch with `top` begins that a cube at height `y` in the slab `s` along lets
 * go (and starts to flicker); `jitter` is the slab's own number, 0 to 1.
 */
export const releaseAt = (top: number, s: number, y: number, jitter: number) =>
	(top - slabOf(s)) / FALL.speed + jitter * FALL.jitter + Math.max(0, y - FLOOR) * FALL.rise;

/** How far down a cube is, `t` seconds after it let go. */
export const droppedBy = (t: number) => (t <= FALL.warn ? 0 : 0.5 * FALL.g * (t - FALL.warn) ** 2);

/**
 * A person turning, trying to hold their form (the shader's `glitchOf`): jolted out of place
 * `rate` times a second, by whole steps of `step`, as far as `reach`. The city itself only
 * blinks at that rate, where it stands.
 */
export const GLITCH = { rate: 14, step: 0.375, reach: 1.4 } as const;

/**
 * The picture tearing as the city breaks: `rate` times a second there is a chance (`chance`) of a
 * burst `long` of that slot, in which some of `bands` bands of the screen are thrown aside by up
 * to `shift` of its width.
 */
export const TEAR = { rate: 2, chance: 0.4, long: 0.22, bands: 11, shift: 0.09 } as const;

/**
 * The shutter, as it gives way: its slats (a cube's depth at `s0` to `s1`, `half` either side,
 * `high` over the floor) come off in strips, tip back, and fall all the way into the black hole
 * (`void.ts`), `gone` seconds after they let go.
 */
export const SHUTTER = {
	s0: GATE.s - 0.75,
	s1: GATE.s,
	half: GATE.shutter.half,
	high: GATE.shutter.high,
	strip: 1.5,
	gone: 4.5,
	/** Seconds it holds while your head comes round to it, and the building waits after it. */
	hold: 0.8,
	after: 0.9
} as const;

/** Where each stretch runs, `[foot, top]` along the street, and the beat it goes at. */
export const STRETCHES: readonly { foot: number; top: number; at: string }[] = [
	// the first while you are still turned to UPTIME, watching it wake (its clock is the city's)
	{ foot: LEGS[0].from[1] + 6, top: ARCADE.s - 1.5, at: 'seen' },
	{ foot: LEGS[1].from[1] + 6, top: LEGS[0].from[1] + 6, at: LEGS[1].id },
	{ foot: LEGS[2].from[1] + 6, top: LEGS[1].from[1] + 6, at: LEGS[2].id },
	// once you are off the street, all of it but the station, which you come back down through
	{ foot: STATION_CLEAR, top: LEGS[2].from[1] + 6, at: LEGS[3].id },
	{ foot: CHASE_EDGE[1] + 5, top: STATION_CLEAR, at: 'cliff' }
];

/**
 * The viaduct over the arches behind the street gives way as the train comes out over it (leg
 * 4): all of it, deck, rails, piers and the bars in them, from just short of the tunnel's mouth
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
	half: 100,
	sink: 6,
	depth: [160, 320]
} as const;

/** Where nothing of the city's sea is drawn under the street: it stands over the dark. */
export const HOLE = {
	s0: VOID.s - VOID.radius * 1.2,
	s1: ARCADE.s + 92,
	half: CLIFF.half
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
