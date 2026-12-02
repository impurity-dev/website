import { describe, expect, it } from 'vitest';
import { handCells, HAND_CELL, type HandsPose } from './hands';
import { CELL, Kind } from './lattice';

const pose = (over: Partial<HandsPose> = {}): HandsPose => ({
	eye: [100, 50, 20],
	forward: [0, 0, 1],
	right: [1, 0, 0],
	up: [0, 1, 0],
	time: 0,
	phase: 0,
	pace: 0,
	typing: 0,
	tapTime: 0,
	reach: 0,
	...over
});
const mean = (cells: { at: number[] }[], i: number) =>
	cells.reduce((n, c) => n + c.at[i], 0) / cells.length;

describe('the visitor’s hands', () => {
	it('are built of cells much finer than the city’s', () => {
		expect(HAND_CELL).toBeLessThan(CELL / 8);
		expect(handCells(pose()).length).toBeGreaterThan(150);
	});

	it('hang in front of the eye, below the middle of the view, one on each side', () => {
		const cells = handCells(pose());
		const left = cells.filter((c) => c.at[0] < 100);
		const right = cells.filter((c) => c.at[0] > 100);
		expect(left.length).toBeGreaterThan(50);
		expect(right.length).toBeGreaterThan(50);
		// in front of the camera, and past its near plane
		expect(Math.min(...cells.map((c) => c.at[2] - 20))).toBeGreaterThan(0.05);
		expect(mean(cells, 1)).toBeLessThan(50);
		// no hand is out of reach of the camera
		expect(
			Math.max(...cells.map((c) => Math.hypot(c.at[0] - 100, c.at[1] - 50, c.at[2] - 20)))
		).toBeLessThan(3.5);
	});

	it('ride the view: the same hands, however the head is turned', () => {
		const ahead = handCells(pose());
		// turned to the right: forward is +x, right is -z
		const turned = handCells(pose({ forward: [1, 0, 0], right: [0, 0, -1] }));
		const [a, t] = [ahead[0].at, turned[0].at];
		const offset = (p: number[], e: number[]) => Math.hypot(p[0] - e[0], p[1] - e[1], p[2] - e[2]);
		expect(offset(t, [100, 50, 20])).toBeCloseTo(offset(a, [100, 50, 20]), 6);
		expect(t[0]).toBeGreaterThan(a[0] + 0.5);
	});

	it('pump against each other when running, and hold still when standing', () => {
		const forwardOfEach = (p: HandsPose) => {
			const cells = handCells(p);
			const l = cells.filter((c) => c.at[0] < 100);
			const r = cells.filter((c) => c.at[0] > 100);
			return [mean(l, 2), mean(r, 2)];
		};
		const [sl, sr] = forwardOfEach(pose({ phase: 1 }));
		expect(Math.abs(sl - sr)).toBeLessThan(0.05);
		const [rl, rr] = forwardOfEach(pose({ phase: Math.PI / 2, pace: 1 }));
		expect(Math.abs(rl - rr)).toBeGreaterThan(0.3);
		// and swap half a stride later
		const [ql, qr] = forwardOfEach(pose({ phase: -Math.PI / 2, pace: 1 }));
		expect(Math.sign(ql - qr)).toBe(-Math.sign(rl - rr));
	});

	it('tap with the fingers while keys are pressed', () => {
		const tips = (p: HandsPose) =>
			handCells(p)
				.filter((c) => c.kind === Kind.AvatarVisor)
				.map((c) => c.at[1]);
		const still = tips(pose({ typing: 0, tapTime: 0.3 }));
		const typing = tips(pose({ typing: 1, tapTime: 0.3 }));
		expect(typing.some((y, i) => Math.abs(y - still[i]) > 0.05)).toBe(true);
		expect(tips(pose({ typing: 0, tapTime: 5 }))).toEqual(still);
	});

	it('reach out ahead when a puzzle is solved', () => {
		const far = (p: HandsPose) => Math.max(...handCells(p).map((c) => c.at[2]));
		expect(far(pose({ reach: 1 }))).toBeGreaterThan(far(pose()) + 0.3);
	});
});
