/**
 * Where you stand in the street, and what the eyes rest on: each spot once, in the street's
 * own measures (`STANDS` in `street.ts` is how far along it each is). The way you walk between
 * them, and the point the head turns to for everything that can be looked at. Pure.
 */
import type { Pose } from '$lib/engine/cameras/director';
import { wayThrough } from '$lib/engine/cameras/way';
import type { Vec3Tuple } from '$lib/engine/shared/math';
import { SPOTS, type LookId, type Spot } from './roam';
import { ARCADE, feetAt, FLOOR, GATE, HALF, RAIL, STALL, streetPoint, VENDING } from './street';

/** The eyes over the feet: a person's height, in the street's cubes. */
export const EYES = 6.4;

/** Walking between the spots: along the middle of the road, mouth to arcade. */
export const STREET_WAY = wayThrough(SPOTS, {
	mouth: feetAt('mouth'),
	stall: feetAt('stall'),
	door: feetAt('door')
});

/** Where the arcade's big sign is: what you look at down the street. */
const ARCADE_SIGN = streetPoint(ARCADE.s, 0, FLOOR + ARCADE.door.high + 6);

/** What the eyes rest on at each spot: down the street to the arcade, the stall, the doors. */
const FACES: Record<Spot, Vec3Tuple> = {
	mouth: ARCADE_SIGN,
	stall: streetPoint(STALL.s + STALL.long / 2, STALL.side * (HALF - 3), FLOOR + 6.5),
	door: streetPoint(ARCADE.s, 0, FLOOR + 9)
};

/** Where the eyes are, standing at a spot, and what they rest on. */
export const standAt = (spot: Spot): Pose => {
	const [x, y, z] = feetAt(spot);
	return { position: [x, y + EYES, z], target: FACES[spot] };
};

/** What the head turns to for each thing that can be looked at in the street. */
export const LOOK_AT: Record<LookId, Vec3Tuple> = {
	...FACES,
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
	eye: [-200, 270, 176]
};
