import { describe, expect, it } from 'vitest';
import { lensFor } from '../cameras/head';
import { armVoxels, SCREEN } from './model';
import { armPose, HELD, onArm, ontoCorners, screenCorners, type Body } from './pose';

const body = (changes: Partial<Body> = {}): Body => ({
	fov: lensFor(16 / 9),
	aspect: 16 / 9,
	phase: 0,
	pace: 0,
	time: 0,
	sway: [0, 0],
	raised: 0,
	...changes
});

/** The deck's screen as the view has it, in pixels, held up on a screen of this size. */
const held = (width: number, height: number) => {
	const aspect = width / height;
	const fov = lensFor(aspect);
	const left = armPose('left', body({ fov, aspect, raised: 1 }));
	return screenCorners(left, { fov, width, height });
};

describe('the arms', () => {
	it.each([
		[1600, 900],
		[390, 780]
	])('holds the screen up square, upright and all of it on a %i by %i view', (width, height) => {
		const [tl, tr, br, bl] = held(width, height);
		expect(tl[1]).toBeCloseTo(tr[1]);
		expect(tl[0]).toBeCloseTo(bl[0]);
		expect(tr[0]).toBeGreaterThan(tl[0]);
		expect(bl[1]).toBeGreaterThan(tl[1]);
		for (const [x, y] of [tl, tr, br, bl]) {
			expect(x).toBeGreaterThanOrEqual(0);
			expect(x).toBeLessThanOrEqual(width);
			expect(y).toBeGreaterThanOrEqual(0);
			expect(y).toBeLessThanOrEqual(height);
		}
		// big enough to read, whichever way the view is narrow
		const share = Math.max((tr[0] - tl[0]) / width, (bl[1] - tl[1]) / height);
		expect(share).toBeGreaterThan(HELD.high - 0.03);
	});

	it('swings with the feet, the two against each other', () => {
		const at = (side: 'left' | 'right', phase: number, pace: number) =>
			armPose(side, body({ phase, pace })).origin[2];
		const swing = (side: 'left' | 'right') => at(side, Math.PI / 2, 1) - at(side, Math.PI / 2, 0);
		expect(swing('right')).toBeGreaterThan(0.02);
		expect(swing('left')).toBeLessThan(-0.02);
		expect(armPose('right', body({ phase: 1 }))).toEqual(armPose('right', body()));
	});

	it('sets the screen over everything else under it on the deck', () => {
		const over = armVoxels('left').filter(
			({ at: [x, y, z] }) =>
				x > SCREEN.x[0] && x < SCREEN.x[1] && z > SCREEN.z[0] && z < SCREEN.z[1] && y > SCREEN.y
		);
		expect(over).toEqual([]);
		const centre = onArm(armPose('left', body({ raised: 1 })), [0, SCREEN.y, -27]);
		expect(centre[0]).toBeCloseTo(0);
	});

	it('has the deck on the left arm only, and the thumbs inward', () => {
		const left = armVoxels('left');
		const right = armVoxels('right');
		expect(left.length).toBeGreaterThan(right.length);
		const reach = (voxels: typeof left, pick: (...x: number[]) => number) =>
			pick(...voxels.filter(({ at }) => at[2] > 8).map(({ at }) => at[0]));
		expect(reach(right, Math.min)).toBeLessThan(-9);
		expect(reach(left, Math.max)).toBeGreaterThan(9);
		// only what can be seen is drawn
		expect(right.length).toBeLessThan(30_000);
	});

	it('lays an element onto the corners it is given', () => {
		const matrix = ontoCorners(
			[
				[10, 20],
				[430, 20],
				[430, 320],
				[10, 320]
			],
			420,
			300
		);
		expect(matrix).toBe('matrix3d(1,0,0,0,0,1,0,0,0,0,1,0,10,20,0,1)');
		const flat: [number, number] = [0, 0];
		expect(ontoCorners([flat, flat, flat, flat], 420, 300)).toBeUndefined();
	});
});
