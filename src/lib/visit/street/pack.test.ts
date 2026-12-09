import { describe, expect, it } from 'vitest';
import type { Vec3Tuple } from '$lib/engine/shared/math';
import { Pack, PACK } from './pack';

const run = (pack: Pack, from: number, to: number) => {
	for (let x = from; x <= to; x++) {
		pack.see([x, 0, 0]);
		pack.step(1 / 32);
	}
};
const wait = (pack: Pack, seconds: number) => {
	for (let t = 0; t < seconds; t += 0.05) pack.step(0.05);
};
const first = (pack: Pack) => pack.head()!;

describe('the pack on your heels', () => {
	it('comes from behind you, and closes while you stand', () => {
		const pack = new Pack();
		pack.start([31, 0, 0], [0, 0, 0]);
		expect(first(pack)[0]).toBeCloseTo(31 - PACK.start);
		wait(pack, 2);
		expect(first(pack)[0]).toBeCloseTo(31 - PACK.near);
		expect(pack.chasers().filter(Boolean).length).toBeGreaterThan(4);
	});

	it('goes only where you went, round your corners', () => {
		const pack = new Pack();
		pack.start([0, 0, 0]);
		run(pack, 1, 40);
		for (let z = 1; z <= 40; z++) pack.see([40, 0, z]);
		wait(pack, 0.3);
		for (const chaser of pack.chasers()) {
			if (!chaser) continue;
			const [x, , z] = chaser.at;
			expect(Math.min(Math.abs(z), Math.abs(x - 40))).toBeLessThanOrEqual(PACK.aside + 1e-6);
		}
	});

	it('is never left far behind', () => {
		const pack = new Pack();
		pack.start([0, 0, 0]);
		for (let x = 1; x <= 100; x++) pack.see([x, 0, 0]);
		pack.step(0.01);
		expect(first(pack)[0]).toBeCloseTo(100 - PACK.far);
	});

	it('takes you when you are caught, and stops short for the snow globe', () => {
		const taken = new Pack();
		const held = new Pack();
		for (const pack of [taken, held]) pack.start([31, 0, 0], [0, 0, 0]);
		taken.take();
		held.hold();
		wait(taken, 1);
		wait(held, 1);
		expect(first(taken)[0]).toBeCloseTo(31 - PACK.on);
		expect(first(held)[0]).toBeCloseTo(31 - PACK.held);
	});

	it('starts again where you are put, rather than crossing to it', () => {
		const pack = new Pack();
		pack.start([31, 0, 0], [0, 0, 0]);
		const there: Vec3Tuple = [500, 0, 500];
		pack.see(there);
		expect(pack.head()).toBeUndefined();
		expect(pack.chasers().every((c) => c === undefined)).toBe(true);
	});
});
