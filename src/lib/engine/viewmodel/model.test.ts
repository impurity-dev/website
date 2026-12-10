import { describe, expect, it } from 'vitest';
import { armVoxels, type ArmVoxel } from './model';

const left = armVoxels('left');
const right = armVoxels('right');
const mean = (voxels: ArmVoxel[], of: (v: ArmVoxel) => number) =>
	voxels.reduce((sum, v) => sum + of(v), 0) / voxels.length;

describe('the arms as voxels', () => {
	it('has the deck on the left forearm only, and the thumbs inward', () => {
		expect(left.forearm.length).toBeGreaterThan(right.forearm.length);
		expect(left.hand.length).toBe(right.hand.length);
		const reach = (voxels: ArmVoxel[], pick: (...x: number[]) => number) =>
			pick(...voxels.filter(({ at }) => at[2] > 8).map(({ at }) => at[0]));
		expect(reach(right.hand, Math.min)).toBeLessThan(-8);
		expect(reach(left.hand, Math.max)).toBeGreaterThan(8);
		// only what can be seen is drawn
		expect(right.forearm.length + right.hand.length).toBeLessThan(30_000);
	});

	it('splits each arm at the wrist: the forearm behind it, the hand ahead', () => {
		for (const { forearm, hand } of [left, right]) {
			expect(Math.max(...forearm.map(({ at }) => at[2]))).toBeLessThan(3);
			expect(Math.min(...hand.map(({ at }) => at[2]))).toBeGreaterThan(-10);
		}
	});

	it('curls the fingers toward the palm, the little finger most', () => {
		const tips = right.hand.filter(({ at }) => at[2] > 18);
		expect(tips.length).toBeGreaterThan(0);
		expect(mean(tips, ({ at }) => at[1])).toBeLessThan(-2.5);
		const lowest = (x0: number, x1: number) =>
			Math.min(
				...right.hand
					.filter(({ at }) => at[0] > x0 && at[0] < x1 && at[2] > 14)
					.map(({ at }) => at[1])
			);
		// the little finger (on +x) bends further down than the first
		expect(lowest(4, 7)).toBeLessThan(lowest(-7, -4));
	});

	it('knows how far along the arm each voxel is, elbow to fingertips', () => {
		for (const { forearm, hand } of [left, right]) {
			for (const { along } of [...forearm, ...hand]) {
				expect(along).toBeGreaterThanOrEqual(0);
				expect(along).toBeLessThanOrEqual(1);
			}
			expect(mean(forearm, (v) => v.along)).toBeLessThan(mean(hand, (v) => v.along));
		}
		const near = left.forearm.filter(({ at }) => at[2] < -45);
		expect(Math.max(...near.map((v) => v.along))).toBeLessThan(0.15);
	});
});
