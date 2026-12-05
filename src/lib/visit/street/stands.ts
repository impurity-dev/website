/**
 * Where you stand in the street, and what the eyes rest on: each spot once, in the street's
 * own measures (`STANDS` in `street.ts` is how far along it each is). The way you walk between
 * them, and the point the head turns to for everything that can be looked at. Pure.
 */
import type { Pose } from '$lib/engine/cameras/director';
import { wayThrough, type Way } from '$lib/engine/cameras/way';
import type { Vec3Tuple } from '$lib/engine/shared/math';
import type { LookId } from './roam';
import { RUNS, type Mark } from './chase';
import { FALL_SECONDS, fallingAt, RIFT } from './fall';
import {
	ARCADE,
	feetAt,
	FLOOR,
	GATE,
	HALF,
	RAIL,
	STALL,
	STREET_FEET,
	streetPoint,
	VENDING,
	CARRIAGE,
	DOORWAY,
	STATION_FEET,
	ACROSS,
	rideAt,
	STOP
} from './street';

/** The eyes over the feet: a person's height, in the street's cubes. */
export const EYES = 6.4;

/**
 * Where you can be made to stand in the street: in the train as it stands at the station, at
 * its door, down the platform, through the gates and the stairs; its spots; and `out`, a few
 * paces down from the arcade's door, where you are on the way out when something stirs.
 */
export const STANDS_IN_ORDER = [
	'carriage',
	'doorway',
	'platform',
	'gates',
	'stairtop',
	'stairfoot',
	'mouth',
	'stall',
	'out',
	'door'
] as const;
/** A way of the chase, run from where its leg begins to where it ends (`chase.ts`). */
export type RunStand = `run:${string}`;
export type Stand = (typeof STANDS_IN_ORDER)[number] | RunStand | 'falling';

/** Whether a stand is one of the chase's runs. */
export const isRun = (stand: string): stand is RunStand => stand.startsWith('run:');

/** A point given on the street's grid, `[u, y, s]`, in the world. */
const grid = ([u, y, s]: Vec3Tuple) => streetPoint(s, u, y);

/** Walking between the stands: off the train, down from the station, along the road to the arcade. */
export const STREET_WAY = wayThrough<(typeof STANDS_IN_ORDER)[number]>(STANDS_IN_ORDER, {
	carriage: grid(CARRIAGE),
	doorway: grid(DOORWAY),
	platform: grid(STATION_FEET.platform),
	gates: grid(STATION_FEET.gates),
	stairtop: grid(STATION_FEET.stairtop),
	stairfoot: grid(STATION_FEET.stairfoot),
	mouth: feetAt('mouth'),
	stall: feetAt('stall'),
	out: feetAt('out'),
	door: feetAt('door')
});

/** Where the arcade's big sign is: what you look at down the street. */
const ARCADE_SIGN = streetPoint(ARCADE.s, 0, FLOOR + ARCADE.door.high + 6);

/** What the eyes rest on at each stand: down the street to the arcade, the stall, the doors, back up the street. */
const FACES: Record<(typeof STANDS_IN_ORDER)[number], Vec3Tuple> = {
	// out of the train's windows, the platform side, a little ahead
	carriage: streetPoint(RAIL.s - 40, CARRIAGE[0] - 16, CARRIAGE[1] + 6),
	doorway: streetPoint(RAIL.s - 40, -6, CARRIAGE[1] + 5),
	platform: streetPoint(0, -10, FLOOR + 8),
	gates: streetPoint(0, -9, FLOOR + 6),
	stairtop: streetPoint(0, -9, FLOOR + 6),
	stairfoot: ARCADE_SIGN,
	mouth: ARCADE_SIGN,
	stall: streetPoint(STALL.s + STALL.long / 2, STALL.side * (HALF - 3), FLOOR + 6.5),
	out: streetPoint(0, 0, FLOOR + 9),
	door: streetPoint(ARCADE.s, 0, FLOOR + 9)
};

/**
 * Where the eyes are `t` seconds into the ride in: in the train by your door, carried along the
 * line with it (`rideAt`), looking out of the windows on the platform's side.
 */
export const ridingAt = (t: number): Pose => {
	const along = rideAt(t) - STOP;
	const carry = ([x, y, z]: Vec3Tuple): Vec3Tuple => [
		x + ACROSS[0] * along,
		y,
		z + ACROSS[1] * along
	];
	const [x, y, z] = STREET_WAY.feet.carriage;
	return { position: carry([x, y + EYES, z]), target: carry(FACES.carriage) };
};

/** Down into the drop past the shutter, once it has given way. */
const DROP = streetPoint(GATE.s - 60, 0, FLOOR - 18);

/** The feet of a point of the chase. */
const markAt = ([u, s, lift = 0]: Mark) => streetPoint(s, u, STREET_FEET + lift);

/** Each way of the chase, on foot: from its leg's start, through its points, to its end. */
export const RUN_WAYS: Readonly<Record<string, Way<string>>> = Object.fromEntries(
	Object.entries(RUNS).map(([word, marks]) => {
		const ids = marks.map((_, i) => String(i));
		return [word, wayThrough(ids, Object.fromEntries(marks.map((m, i) => [String(i), markAt(m)])))];
	})
);

/** The way a run of the chase takes. */
export const runWay = (stand: RunStand) => RUN_WAYS[stand.slice(4)];

/** Where the eyes are, standing at a stand, and what they rest on. */
export const standAt = (spot: Stand): Pose => {
	// falling: where the fall ends, at the portal (the walker follows `fallingAt` there)
	if (spot === 'falling') return fallingAt(FALL_SECONDS + RIFT.reached);
	if (isRun(spot)) {
		const way = runWay(spot);
		const [x, y, z] = way.pointOn(way.length).at;
		// at the end of a run, on the way it was going
		const marks = RUNS[spot.slice(4)];
		const [[u0, s0], [u1, s1]] = marks.slice(-2);
		const far = 40 / (Math.hypot(u1 - u0, s1 - s0) || 1);
		const ahead = streetPoint(s1 + (s1 - s0) * far, u1 + (u1 - u0) * far, y + EYES);
		return { position: [x, y + EYES, z], target: ahead };
	}
	const [x, y, z] = STREET_WAY.feet[spot];
	return { position: [x, y + EYES, z], target: FACES[spot] };
};

/** What the head can be turned to in the street: what can be looked at, and the drop. */
export type Regard = LookId | 'drop' | 'wreck';

/** What the head turns to for each thing that can be looked at in the street. */
export const LOOK_AT: Record<Regard, Vec3Tuple> = {
	mouth: FACES.mouth,
	stall: FACES.stall,
	door: FACES.door,
	arcade: ARCADE_SIGN,
	signs: streetPoint(100, -HALF, 34),
	lanterns: streetPoint(55, 0, 12),
	vending: streetPoint(VENDING[0].s, -HALF, FLOOR + 3),
	wires: streetPoint(60, 0, 24),
	rail: streetPoint(RAIL.s, 0, RAIL.y),
	shutter: streetPoint(GATE.s, 0, FLOOR + GATE.shutter.high / 2),
	cook: streetPoint(STALL.s + 3, HALF - 3, FLOOR + 6.5),
	people: streetPoint(92, 9.75, FLOOR + 6),
	// the tower, over the roofs
	eye: [-200, 270, 176],
	drop: DROP,
	// the train over the arches behind the street, coming down
	wreck: streetPoint(RAIL.s, -50, FLOOR + 9)
};
