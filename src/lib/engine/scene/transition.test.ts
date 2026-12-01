import { describe, expect, it } from 'vitest';
import type { Pose } from '../cameras/director';
import {
	BASE_FOV,
	IN_START,
	sampleTransition,
	SWAP_AT,
	TRANSITION_DURATION,
	WARP_FOV,
	type TransitionPlan
} from './transition';

const p = (x: number): Pose => ({ position: [x, 0, 0], target: [x + 10, 0, 0] });
const plan: TransitionPlan = {
	from: p(0),
	out: p(40),
	entry: p(100),
	rest: p(140),
	color: [1, 0, 0]
};

describe('sampleTransition', () => {
	it('is fast: well under a second and a half end to end', () => {
		expect(TRANSITION_DURATION).toBeLessThan(1.5);
		expect(SWAP_AT).toBeLessThan(IN_START);
		expect(IN_START).toBeLessThan(TRANSITION_DURATION);
	});

	it('starts at the origin pose with a clear screen and normal lens', () => {
		const frame = sampleTransition(plan, 0);
		expect(frame.pose).toEqual(plan.from);
		expect(frame).toMatchObject({ cover: 0, fov: BASE_FOV, swapped: false, done: false });
	});

	it('accelerates into the lunge while the lens widens', () => {
		const early = sampleTransition(plan, SWAP_AT * 0.25).pose.position[0];
		const late = sampleTransition(plan, SWAP_AT * 0.75).pose.position[0];
		expect(early).toBeLessThan(late - early);
		expect(sampleTransition(plan, SWAP_AT * 0.99).fov).toBeGreaterThan(BASE_FOV);
	});

	it('is fully covered at the swap, sitting at the destination entry', () => {
		const frame = sampleTransition(plan, SWAP_AT);
		expect(frame.cover).toBe(1);
		expect(frame.swapped).toBe(true);
		expect(frame.pose).toEqual(plan.entry);
		expect(frame.fov).toBe(WARP_FOV);
	});

	it('the wall only rises late in the lunge', () => {
		expect(sampleTransition(plan, 0.1).cover).toBe(0);
		expect(sampleTransition(plan, SWAP_AT * 0.95).cover).toBeGreaterThan(0.5);
	});

	it('decelerates into the rest pose, lens normal, screen clear', () => {
		const frame = sampleTransition(plan, TRANSITION_DURATION);
		expect(frame.done).toBe(true);
		expect(frame.cover).toBe(0);
		expect(frame.fov).toBeCloseTo(BASE_FOV);
		expect(frame.pose.position[0]).toBeCloseTo(140);
	});

	it('covers monotonically up to the swap and clears monotonically after', () => {
		let last = -1;
		for (let t = 0; t <= SWAP_AT; t += 0.02) {
			const { cover } = sampleTransition(plan, t);
			expect(cover).toBeGreaterThanOrEqual(last);
			last = cover;
		}
		last = 2;
		for (let t = SWAP_AT; t <= TRANSITION_DURATION; t += 0.02) {
			const { cover } = sampleTransition(plan, t);
			expect(cover).toBeLessThanOrEqual(last);
			last = cover;
		}
	});
});
