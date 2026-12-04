import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BUILD, BUILD_SECONDS, BUILT, builtAt } from './build';

const feet = [0, 0, 0] as const;
const at = (x: number, y: number, z: number) => builtAt([...feet], [x, y, z]);

describe('the world built round you', () => {
	it('lays the ground first, out from the feet, nearest first', () => {
		expect(at(0, 0.5, 0)).toBe(0);
		expect(at(0, 0.5, 30)).toBeLessThan(at(0, 0.5, 120));
		// the whole street's floor is down before anything rises
		expect(at(0, 0.5, 150)).toBeLessThan(BUILD.hold);
	});

	it('then raises everything out of it, bottom up, the near before the far', () => {
		for (const [x, z] of [
			[12, 10],
			[-15, 80],
			[40, 200]
		]) {
			expect(at(x, 3, z)).toBeGreaterThanOrEqual(BUILD.hold - BUILD.ripple);
			expect(at(x, 3, z)).toBeLessThan(at(x, 40, z));
			expect(at(x, 40, z)).toBeLessThan(at(x, 120, z));
		}
		// a little ahead or behind its neighbours (the ripple), never by much
		expect(Math.abs(at(12, 30, 40) - at(13, 30, 40))).toBeLessThan(0.1);
		expect(at(12, 30, 20)).toBeLessThan(at(12, 30, 160));
	});

	it('is finished by the time it says, however far and tall', () => {
		expect(at(5000, 900, 0) + BUILD.pop).toBeLessThan(BUILD_SECONDS);
		// short: a view of it, not a wait
		expect(BUILD_SECONDS).toBeLessThan(10);
		expect(BUILT).toBeGreaterThan(1000);
	});

	it('is worked out the same way by the shaders', () => {
		const chunk = readFileSync('src/lib/engine/shaders/wgsl/chunks/build.wgsl', 'utf8');
		const names = {
			SPREAD: BUILD.spread,
			GROUND: BUILD.ground,
			HOLD: BUILD.hold,
			TRAVEL: BUILD.travel,
			REACH: BUILD.reach,
			RISE: BUILD.rise,
			EASE: BUILD.ease,
			RIPPLE: BUILD.ripple,
			POP: BUILD.pop,
			GLOW: BUILD.glow
		};
		for (const [name, value] of Object.entries(names))
			expect(chunk, name).toMatch(new RegExp(`const BUILD_${name} = ${value}(\\.0)?;`));
		// a build past this many seconds is taken as whole
		expect(chunk).toContain('elapsed > 1000.0');
		for (const shader of ['town.vertex.wgsl', 'chunks/lattice-vertex.wgsl'])
			expect(readFileSync(`src/lib/engine/shaders/wgsl/${shader}`, 'utf8'), shader).toContain(
				'built.scale'
			);
	});
});
