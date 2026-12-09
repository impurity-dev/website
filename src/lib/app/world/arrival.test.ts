import { describe, expect, it, vi } from 'vitest';
import { BUILD, builtAt } from '$lib/engine/effects/build';
import { HEIGHTS, placeOf } from '$lib/visit/city/realm/plan';
import { WARP_IN } from '$lib/engine/scene/transition';
import { RIDE_LOOKS } from '$lib/visit/street/stands';
import { RIDE_STAGE } from '$lib/visit/street/set';
import { LINE } from '$lib/visit/street/layout';
import { RIDE, STOP, TRAIN, TRAIN_DECK, TRAIN_LENGTH, trainBuiltAt } from '$lib/visit/street/train';

vi.mock('@babylonjs/lite', () => import('$lib/test/lite-mock'));

describe('coming out of the warp onto the train', () => {
	// the ride begins as the voxel tunnel does; the world is built from its light
	const lit = WARP_IN.cut;

	it('keeps you looking down your car until the train is whole round you', () => {
		const whole =
			lit +
			BUILD.pop +
			Math.max(
				trainBuiltAt(-TRAIN_LENGTH / 2, TRAIN_DECK + TRAIN.high),
				trainBuiltAt(TRAIN_LENGTH / 2, TRAIN_DECK + TRAIN.high)
			);
		const turns = RIDE_LOOKS[1].at;
		expect(RIDE_LOOKS[1].round).toBe(RIDE_LOOKS[0].round);
		// all but the last of it, the far roof
		expect(turns).toBeGreaterThan(whole - 1);
	});

	it('builds the city as you come to it: barely begun when you first look, whole by the tunnel', () => {
		const tunnel = (RIDE.from - STOP - LINE.tunnel) / RIDE.pace;
		// how long into the ride a point of the city, so far up, is there
		const there = (ward: Parameters<typeof placeOf>[0], up: number) => {
			const [x, , z] = placeOf(ward).centre;
			return RIDE_STAGE.from + builtAt(RIDE_STAGE.focus, [x, up, z], RIDE_STAGE.shape) + BUILD.pop;
		};
		const looking = RIDE_LOOKS.find((k) => k.round > 40)!.at;
		for (const ward of ['tower', 'ledger-quarter', 'derived-yards', 'west-bank'] as const) {
			expect(there(ward, HEIGHTS[ward]), ward).toBeGreaterThan(looking + 8);
			expect(there(ward, HEIGHTS[ward]), ward).toBeLessThan(tunnel);
		}
		// the tower is still climbing in the last stretch
		expect(there('tower', HEIGHTS.tower)).toBeGreaterThan(tunnel - 6);
	});
});
