import { describe, expect, it, vi } from 'vitest';
import { createShaderMaterial } from '@babylonjs/lite';
import { createFakeScene } from '#lib/test/lite-mock';
import { undeclaredUniforms } from '#lib/test/shader-uniforms';
import { introSnapshot } from '#lib/visit/city/realm/intro';
import { ShaderManager } from '#lib/engine/shaders/manager';
import { DOWN_SECONDS, DRONE_COUNT, Fleet } from './fleet';
import { DroneFlock } from './flock';
import { divePosition, droneState, HULL, overTops } from './flight';
import { setShaderVector3 } from '@babylonjs/lite';
import { worldToScreen } from '#lib/engine/scene/framing';
import type { Patrol } from '#lib/engine/scene/realm';
import { huntLevel } from './hunt-level';

vi.mock('@babylonjs/lite', () => import('#lib/test/lite-mock'));

const patrol: Patrol = { centre: [0, 0, 0], radius: 40, height: 20, floor: 1 };
const quarry: [number, number, number] = [-60, 12, 0];
const view = {
	pose: {
		position: [-90, 14, 0] as [number, number, number],
		target: [0, 20, 0] as [number, number, number]
	},
	fov: 0.8,
	aspect: 16 / 9
};
const apart = (a: number[], b: number[]) => Math.hypot(...a.map((v, i) => v - b[i]));

describe('a diving drone', () => {
	it('comes in from far up to one side, and ends close in front, above the terminal', () => {
		const at = (t: number) => worldToScreen(view, divePosition(view, t));
		expect(at(0).depth).toBeGreaterThan(at(1).depth * 3);
		expect(at(0).at[1]).toBeGreaterThan(at(1).at[1]);
		for (const t of [0, 0.5, 1]) {
			expect(Math.abs(at(t).at[0])).toBeLessThan(1);
			expect(at(t).at[1]).toBeGreaterThan(0);
			expect(at(t).at[1]).toBeLessThan(1);
		}
		expect(divePosition(view, 7)).toEqual(divePosition(view, 1));
	});
});

describe('droneState', () => {
	const times = Array.from({ length: 200 }, (_, i) => i * 0.7);

	it('patrols inside its air, lighting the ground', () => {
		for (const t of times) {
			const { position, target } = droneState(1, 4, t, patrol, 0, quarry);
			expect(Math.hypot(position[0], position[2])).toBeLessThanOrEqual(patrol.radius + 1e-6);
			expect(position[1]).toBeGreaterThan(patrol.height - 2);
			expect(target[1]).toBe(patrol.floor);
		}
	});

	it('closes on you and turns its light on you as the hunt rises', () => {
		for (const t of times.slice(0, 20)) {
			const calm = droneState(0, 4, t, patrol, 0, quarry);
			const locked = droneState(0, 4, t, patrol, 1, quarry);
			expect(apart(locked.position, quarry)).toBeLessThan(16);
			expect(apart(locked.position, quarry)).toBeLessThan(apart(calm.position, quarry));
			expect(apart(locked.target, quarry)).toBeCloseTo(0);
		}
	});

	it('hunts as hard as the Watcher is looking, and not at all for a ghost', () => {
		expect(huntLevel(undefined)).toBe(0);
		expect(huntLevel(introSnapshot(undefined))).toBe(0);
		expect(huntLevel(introSnapshot('searching'))).toBeLessThan(
			huntLevel(introSnapshot('locked'))
		);
		expect(huntLevel({ ...introSnapshot('locked'), ghost: true })).toBe(0);
	});
});

describe('DroneFlock', () => {
	const setup = () => {
		const shaders = new ShaderManager();
		const fleet = new Fleet();
		const flock = new DroneFlock({ scene: createFakeScene(), shaders, fleet });
		const fly = (seconds: number) => {
			let spots = flock.update(0, { patrol, snapshot: undefined, view });
			for (let t = 0; t < seconds; t += 0.1)
				spots = flock.update(0.1, { patrol, snapshot: undefined, view });
			return spots;
		};
		return { flock, fleet, shaders, fly };
	};

	it('declares every uniform its shaders read', () => {
		vi.mocked(createShaderMaterial).mockClear();
		const { shaders } = setup();
		for (const [options] of vi.mocked(createShaderMaterial).mock.calls) {
			const name = options.name!.includes('beam') ? 'beam' : 'watcher';
			expect(undeclaredUniforms(shaders.get(name), options.uniforms)).toEqual([]);
		}
	});

	it('lights one pool per drone in the air', () => {
		const { fly } = setup();
		expect(fly(1)).toHaveLength(DRONE_COUNT);
	});

	it('loses a killed drone and its light, then gets it back', () => {
		const { fleet, fly } = setup();
		fleet.kill(2);
		expect(fly(1)).toHaveLength(DRONE_COUNT - 1);
		expect(fly(DOWN_SECONDS)).toHaveLength(DRONE_COUNT);
	});

	it('never flies into anything: over whatever stands under it, and a killed one lands on it', () => {
		const shaders = new ShaderManager();
		const fleet = new Fleet();
		const flock = new DroneFlock({ scene: createFakeScene(), shaders, fleet });
		// a city of towers everywhere, taller than they patrol
		const air = () => 50;
		const heights = () =>
			vi
				.mocked(setShaderVector3)
				.mock.calls.filter(([, name]) => name === 'eyeCentre')
				.map(([, , at]) => (at as unknown as number[])[1]);
		vi.mocked(setShaderVector3).mockClear();
		for (let t = 0; t < 3; t += 0.1)
			flock.update(0.1, { patrol, snapshot: undefined, view, air });
		// every part of every drone, its ring clear of the tops
		expect(Math.min(...heights())).toBeGreaterThanOrEqual(50 + HULL.over - 1.2);
		fleet.kill(1);
		vi.mocked(setShaderVector3).mockClear();
		for (let t = 0; t < 4; t += 0.1)
			flock.update(0.1, { patrol, snapshot: undefined, view, air });
		expect(Math.min(...heights())).toBeGreaterThanOrEqual(50 + 0.6 - 1.2);
	});
});

describe('keeping over things', () => {
	it('lifts a point under the tops over them, and leaves one over them be', () => {
		const air = (x: number) => (x > 0 ? 30 : 5);
		expect(overTops([10, 12, 0], air)).toEqual([10, 30 + HULL.over, 0]);
		expect(overTops([-10, 12, 0], air)).toEqual([-10, 12, 0]);
		expect(overTops([10, 12, 0], undefined)).toEqual([10, 12, 0]);
	});
});
