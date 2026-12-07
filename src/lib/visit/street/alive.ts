/**
 * The street coming alive (TUTORIAL 16.1, owner 2026-12-05): there is no separate sea. The
 * Watcher is looking, and the city's own voxels come alive under its eye, from IRIS (the eye's
 * all along) outward: the ground heaves and rolls like a sea, each building meets its fate by
 * its seed (it decays, cubes coming loose and falling; it grows tentacles; or it twists), and
 * everything turns red. Behind you as you run, the street falls away a stretch at a time; at its
 * shut end the shutter gives way, the building behind it goes, and the street ends in a sheer
 * drop into the turning city. Pure; the `town` shader mirrors the numbers (`chunks/alive.wgsl`,
 * a test keeps them equal).
 */
import type { Mood } from '$lib/engine/effects/turn';
import type { Vec3Tuple } from '$lib/engine/shared/math';
import { ARCADE, AXIS, FLOOR, GATE, HALF, RAIL, streetPoint } from './layout';
import { CHASE_EDGE, LEGS } from './chase';
import { ARCHES, QUARTER } from './quarter';
import { TRAIN } from './train';

/** Along the street, just past the station (its canopy over the line ends a little short of it). */
const STATION_CLEAR = RAIL.s + TRAIN.half + 11.75;

/** How the city wakes: from IRIS's front, down the street at `speed`, red over `ramp` seconds. */
export const ALIVE = {
	from: ARCADE.s,
	speed: 12,
	ramp: 3,
	/** How high the ground heaves once it is alive. */
	heave: 0.9,
	/** What counts as ground: inside the street's walls and under this. */
	low: FLOOR + 9,
	/** A decaying building: the share of its cubes that come loose, over how many seconds. */
	loose: 0.35,
	decay: 10
} as const;

/**
 * The ways behind the row run close between walls: there the buildings sway only this much of
 * their reach, so nothing comes into your face. Across (`u0` to `u1`) and along (`s0` to `s1`).
 */
export const WAYS = { u0: -58, u1: -11, s0: 36, s1: 80, sway: 0.1 } as const;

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
 * The street falling away behind you, a stretch at a time (inside its walls; the buildings
 * stand): the first as the city wakes, before your eyes; each after as you leave it, from its
 * far end toward you, gone into the dark under the city. A stretch's top is the end nearer IRIS.
 */
export const FALL = { speed: 30, g: 30, gone: 3.5 } as const;

/** Where each stretch runs, `[foot, top]` along the street, and the beat it goes at. */
export const STRETCHES: readonly { foot: number; top: number; at: string }[] = [
	// the first while you are still turned to IRIS, watching it wake (its clock is the city's)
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
 * (where the steel gallery stands) to the far wall, falls into the quarter `after` seconds into
 * the wreck.
 */
export const SPAN = {
	u0: QUARTER.u0,
	u1: -29,
	half: ARCHES.half,
	after: 0.9
} as const;

/**
 * The cliff behind the shutter: past `near` the building at the shut end gives way (down to
 * `back`, it falls), and beyond it the city sinks into a chasm as far as `far`, `half` either
 * side, each block to its own depth.
 */
export const CLIFF = {
	near: GATE.s + 0.75,
	back: GATE.s - GATE.deep,
	far: GATE.s - GATE.deep - 40,
	half: 100,
	sink: 6,
	depth: [40, 160]
} as const;

/** Where nothing of the city's sea is drawn under the street: it stands over the dark. */
export const HOLE = { s0: CLIFF.far - 10, s1: ARCADE.s + 92, half: CLIFF.half } as const;

/** A clock this far on: whatever was going to happen has. */
export const LONG_AGO = 1000;

/** The beats before the city wakes. */
const ASLEEP = ['ride', 'platform', 'roam', 'arcade', 'leave', 'stir', 'notice'];

/** The order of the beats from the city waking, for what a world built late finds done. */
const AWAKE = ['seen', ...LEGS.map((l) => l.id), 'cliff', 'fall', 'through'];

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
