import { describe, expect, it } from 'vitest';
import type { Vec3Tuple } from '$lib/engine/shared/math';
import { Material } from '$lib/engine/voxels/town';
import { BODY, clipsOf, type Solid } from '$lib/test/clearance';
import { SPAN } from './alive';
import { LEGS } from './chase';
import { inWay } from './clearance';
import { STREET_LAYOUT } from './stands';
import { ACROSS, AXIS, EYES, MOUTH, RAIL, streetBlocks, streetPoint, WIDER } from './street';

/** Hidden until they strike, or carried by the shader where the way does not run (the train). */
const AWAY = new Set<number>([
	Material.Portal,
	Material.Veil,
	// (kept clear of every way by `holes.test.ts`, with its writhing)
	Material.Grasp,
	Material.Lash,
	Material.Hurl,
	Material.Train,
	Material.TrainLit,
	Material.TrainDoor,
	Material.TrainSeat,
	Material.TrainTrim,
	Material.TrainStripe,
	Material.TrainDark,
	Material.TailLight
]);

const blocks = streetBlocks().filter((b) => !AWAY.has(b.material));

/** A point of the world on the street's grid, `[u, y, s]`. */
const ORIGIN = streetPoint(-MOUTH, 0, 0);
const toGrid = ([x, y, z]: Vec3Tuple): Vec3Tuple => {
	const [dx, dz] = [x - ORIGIN[0], z - ORIGIN[2]];
	return [dx * ACROSS[0] + dz * ACROSS[1], y, dx * AXIS[0] + dz * AXIS[1] - MOUTH];
};

/** The arches under the line, gone by the time any way of leg 4 is run (`SPAN`). */
const fallen = ({ at }: Solid) =>
	Math.abs(at[2] - RAIL.s) < SPAN.half + 0.1 && at[0] > SPAN.u0 && at[0] < SPAN.u1;
const LEG4 = new Set([...Object.keys(LEGS[3].ways), ...Object.keys(LEGS[3].tools ?? {})]);

describe('the room to walk the street', () => {
	it('has nothing in the way of the head or body on any hop of the street', () => {
		const clips = clipsOf(
			STREET_LAYOUT,
			blocks,
			{ ...BODY, eyes: EYES },
			{
				local: toGrid,
				skip: (hop, solid) =>
					[hop.from, hop.to].some((id) => LEG4.has(id.slice(4))) && fallen(solid)
			}
		);
		expect(clips).toEqual([]);
	}, 60_000);

	it('keeps the dressing out of the room round every way, and only there', () => {
		// the middle of the street's walk and of a way of the chase, at head height
		expect(inWay(0, 1.6 + EYES, 100)).toBe(true);
		expect(inWay(-20 - WIDER, 8, 53)).toBe(false);
		expect(inWay(-30.2 - WIDER, 1.6 + EYES, 44)).toBe(true);
		// over the head, and off to the side, it is the city's
		expect(inWay(0, 30, 100)).toBe(false);
		expect(inWay(6, 1.6 + EYES, 100)).toBe(false);
	});
});
