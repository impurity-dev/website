import { describe, expect, it } from 'vitest';
import type { Pose } from '../cameras/director';
import {
	advanceElapsed,
	BASE_FOV,
	durationOf,
	PORTAL_TIMING,
	TIMING,
	TRIP,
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

describe('a trip through a door, a warp gate', () => {
	const door: TransitionPlan = { ...plan, portal: true, direction: 'in' };
	const leaving: TransitionPlan = { ...plan, portal: true, direction: 'out' };
	const total = durationOf(PORTAL_TIMING);

	it('takes its time (a cinematic, not a blink), and the ordinary jump does not change', () => {
		expect(total).toBeGreaterThan(3.6);
		expect(total).toBeLessThan(5);
		expect(total).toBe(TRIP.total);
		expect(durationOf(TIMING)).toBe(TRANSITION_DURATION);
		const ordinary = sampleTransition(plan, 0.3);
		expect(ordinary.chaos).toBe(0);
		expect(ordinary.tunnel).toBeUndefined();
	});

	it('keeps the moments in order: gather, swap, light, cut, settle', () => {
		expect(TRIP.gathered).toBeLessThan(TRIP.formed);
		expect(TRIP.formed).toBeLessThan(TRIP.swap);
		expect(TRIP.swap).toBeLessThan(TRIP.cut);
		expect(TRIP.cut).toBeLessThan(TRIP.settled);
		expect(TRIP.settled).toBeLessThanOrEqual(TRIP.total);
	});

	it('breaks the world apart as the camera reaches the door: whole at the start, gone at the swap, made again by the end', () => {
		expect(sampleTransition(door, 0).chaos).toBe(0);
		let last = -1;
		for (let t = 0; t <= TRIP.swap; t += 0.02) {
			const { chaos } = sampleTransition(door, t);
			expect(chaos).toBeGreaterThanOrEqual(last);
			last = chaos;
		}
		expect(sampleTransition(door, TRIP.gathered).chaos).toBeGreaterThan(0.3);
		expect(sampleTransition(door, TRIP.gathered).chaos).toBeLessThan(0.8);
		expect(sampleTransition(door, TRIP.formed).chaos).toBeGreaterThan(0.95);
		expect(sampleTransition(door, TRIP.swap + 0.001).chaos).toBeGreaterThan(0.95);
		// the new place stays unmade until the light has filled the view, then is made again
		expect(sampleTransition(door, TRIP.cut).chaos).toBeGreaterThan(0.95);
		let after = 2;
		for (let t = TRIP.cut; t <= total; t += 0.02) {
			const { chaos } = sampleTransition(door, t);
			expect(chaos).toBeLessThanOrEqual(after);
			after = chaos;
		}
		expect(sampleTransition(door, total).chaos).toBe(0);
		expect(sampleTransition(door, total).done).toBe(true);
	});

	it('draws the world in going in, and throws it away from the camera coming out', () => {
		expect(sampleTransition(door, 0.5).push).toBe(0);
		expect(sampleTransition(leaving, 0.5).push).toBe(1);
		// arriving, the new place is made the same way either way
		expect(sampleTransition(leaving, TRIP.cut + 0.2).push).toBe(0);
	});

	it('forms a tunnel round the camera, runs it faster toward the light, and takes it away after', () => {
		const at = (t: number) => sampleTransition(door, t).tunnel!;
		expect(at(0).amount).toBe(0);
		expect(at(TRIP.formed).amount).toBeCloseTo(1, 1);
		expect(at(TRIP.swap).amount).toBeGreaterThan(0.99);
		expect(at(TRIP.cut + 0.7).amount).toBeLessThan(0.02);
		expect(at(total).amount).toBe(0);
		expect(at(TRIP.cut - 0.1).speed).toBeGreaterThan(at(TRIP.formed).speed);
		// the light comes on after the swap, fills the view at the cut, and recedes
		expect(at(TRIP.swap - 0.1).approach).toBe(0);
		expect(at(TRIP.cut - 0.01).approach).toBeGreaterThan(0.95);
		expect(at(TRIP.cut + 0.6).approach).toBe(0);
		// a flash as the light fills the view
		expect(at(TRIP.cut).flare).toBe(1);
		expect(at(0.2).flare).toBe(0);
		// coming out we tumble
		expect(sampleTransition(leaving, 2).tunnel!.roll).toBeGreaterThan(at(2).roll * 2);
	});

	it('holds the camera at the door while the tunnel does the travelling, then cuts to the new place under the light', () => {
		expect(sampleTransition(door, TRIP.gathered).pose).toEqual(plan.out);
		expect(sampleTransition(door, (TRIP.gathered + TRIP.cut) / 2).pose).toEqual(plan.out);
		expect(sampleTransition(door, TRIP.cut - 0.001).pose).toEqual(plan.out);
		expect(sampleTransition(door, TRIP.cut + 0.001).pose.position[0]).toBeCloseTo(
			plan.entry.position[0],
			0
		);
		expect(sampleTransition(door, total).pose).toEqual(plan.rest);
		expect(sampleTransition(door, total).cover).toBe(0);
	});

	it('is held, when the Watcher intercepts, just short of the swap and not before it starts', () => {
		let elapsed = 0;
		for (let i = 0; i < 400; i++) elapsed = advanceElapsed(elapsed, 0.05, true, PORTAL_TIMING);
		expect(elapsed).toBeLessThan(PORTAL_TIMING.coverStart);
		expect(elapsed).toBeGreaterThan(PORTAL_TIMING.coverStart * 0.4);
		// answered, it goes on
		expect(advanceElapsed(elapsed, 0.5, false, PORTAL_TIMING)).toBeCloseTo(elapsed + 0.5);
	});
});
