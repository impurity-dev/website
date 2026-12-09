import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Blocks, Material } from '$lib/engine/voxels/town';
import { TEAR, SHUTTER, STRETCHES } from './alive';
import { RUNS } from './chase';
import { inWay } from './clearance';
import { FALL_SECONDS, fallingFeet, RIFT } from './fall';
import { grasping, HOLE_SHAPE, HOLES, overHole } from './holes';
import { FLOOR, GATE, HALF } from './layout';
import { VOID, voidOpen, voidRim } from './void';

const chunk = readFileSync('src/lib/engine/shaders/wgsl/chunks/alive.wgsl', 'utf8');
const vertex = readFileSync('src/lib/engine/shaders/wgsl/town.vertex.wgsl', 'utf8');
const constant = (name: string, source = chunk) =>
	Number(new RegExp(`const ${name} = (-?[\\d.]+);`).exec(source)?.[1]);

const made = (build: (blocks: Blocks) => void) => {
	const blocks = new Blocks([0, FLOOR, 0]);
	build(blocks);
	return blocks.out;
};

describe('the holes in the road', () => {
	it('keeps the shader’s numbers the same as its own', () => {
		expect(constant('HOLE_HALF')).toBe(HOLE_SHAPE.half);
		expect(constant('HOLE_AFTER')).toBe(HOLE_SHAPE.after);
		expect(constant('HOLE_RISE')).toBe(HOLE_SHAPE.rise);
		expect(constant('HOLE_DEEP')).toBe(HOLE_SHAPE.deep);
		expect(constant('HOLE_TALL')).toBe(HOLE_SHAPE.tall);
		expect(constant('HOLE_WRITHE')).toBe(HOLE_SHAPE.writhe);
		const listed = [
			...chunk
				.split('const HOLES')[1]
				.split(';')[0]
				.matchAll(/\((-?[\d.]+), (-?[\d.]+)\)/g)
		];
		expect(listed.map(([, s, u]) => ({ s: Number(s), u: Number(u) }))).toEqual(HOLES);
		expect(constant('TEAR_RATE', vertex)).toBe(TEAR.rate);
		expect(constant('TEAR_CHANCE', vertex)).toBe(TEAR.chance);
		expect(constant('TEAR_LONG', vertex)).toBe(TEAR.long);
		expect(constant('TEAR_BANDS', vertex)).toBe(TEAR.bands);
		expect(constant('TEAR_SHIFT', vertex)).toBe(TEAR.shift);
		// no more than two bursts a second
		expect(TEAR.rate).toBeLessThanOrEqual(2);
	});

	it('opens none under a way that is run, nor in a wall', () => {
		const over = Object.entries(RUNS).flatMap(([way, marks]) =>
			marks.slice(1).flatMap((b, i) => {
				const a = marks[i];
				return Array.from({ length: 101 }, (_, k) => k / 100)
					.map((t) => [0, 1, 2].map((j) => (a[j] ?? 0) + ((b[j] ?? 0) - (a[j] ?? 0)) * t))
					.filter(([u, s, lift]) => lift < 1 && overHole(u, s))
					.map(([u, s]) => `${way} ${u.toFixed(1)} ${s.toFixed(1)}`);
			})
		);
		expect(over).toEqual([]);
		for (const hole of HOLES) {
			expect(Math.abs(hole.u) + HOLE_SHAPE.half).toBeLessThan(HALF);
			expect(hole.s).toBeLessThan(STRETCHES[0].top);
		}
	});

	it('sends a tentacle up out of each, writhing clear of every way', () => {
		const tentacles = made(grasping);
		expect(new Set(tentacles.map((b) => b.seed)).size).toBe(HOLES.length);
		const reach = HOLE_SHAPE.writhe;
		for (const { at, seed, along } of tentacles) {
			const [u, y, s] = at;
			const hole = HOLES[Math.floor(seed * 16)];
			// up through its own hole, whatever it does above the road
			if (y < FLOOR + 1.5) {
				expect(Math.abs(u - hole.u)).toBeLessThan(HOLE_SHAPE.half);
				expect(Math.abs(s - hole.s)).toBeLessThan(HOLE_SHAPE.half);
			}
			const far = along > 0.35 ? reach : 0;
			for (const du of [-far, 0, far])
				for (const ds of [-far, 0, far]) expect(inWay(u + du, y, s + ds)).toBe(false);
		}
		expect(tentacles.every((b) => b.material === Material.Grasp)).toBe(true);
	});
});

describe('the black hole under the street', () => {
	it('lies where the shader thinks it does, far under the fall and the portal', () => {
		expect(constant('VOID_S')).toBe(VOID.s);
		expect(constant('VOID_U')).toBe(VOID.u);
		expect(constant('VOID_Y')).toBe(VOID.y);
		expect(fallingFeet(FALL_SECONDS + RIFT.reached)[1] - RIFT.below).toBeGreaterThan(VOID.y + 40);
		const rim = made(voidRim);
		expect(rim.length).toBeGreaterThan(300);
		expect(rim.every((b) => b.material === Material.Debris)).toBe(true);
	});

	it('takes the shutter’s slats, and nothing of its frame', () => {
		expect(constant('SHUTTER_S0')).toBe(SHUTTER.s0);
		expect(constant('SHUTTER_S1')).toBe(SHUTTER.s1);
		expect(constant('SHUTTER_HALF')).toBe(SHUTTER.half);
		expect(constant('SHUTTER_HIGH')).toBe(SHUTTER.high);
		expect(constant('SHUTTER_STRIP')).toBe(SHUTTER.strip);
		expect(constant('SHUTTER_GONE')).toBe(SHUTTER.gone);
		expect(constant('SHUTTER_HOLD')).toBe(SHUTTER.hold);
		expect(constant('SHUTTER_AFTER')).toBe(SHUTTER.after);
		expect(SHUTTER.s1).toBe(GATE.s);
		// long enough to be seen all the way down into it
		expect(0.5 * constant('FALL_G') * SHUTTER.gone ** 2).toBeGreaterThanOrEqual(FLOOR - VOID.y);
	});

	it('opens as the shutter goes, and not before', () => {
		expect(voidOpen(undefined)).toBe(0);
		expect(voidOpen(VOID.opens / 2)).toBeCloseTo(0.5);
		expect(voidOpen(1000)).toBe(1);
	});
});
