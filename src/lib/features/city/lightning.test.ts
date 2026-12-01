import { describe, expect, it, vi } from 'vitest';
import {
	addToScene,
	createShaderMaterial,
	removeFromScene,
	setShaderFloat,
	setThinInstanceCount,
	setThinInstances,
	type Mesh
} from '@babylonjs/lite';
import { createFakeScene } from '$lib/test/lite-mock';
import { seededRandom } from '$lib/test/random';
import { undeclaredUniforms } from '$lib/test/shader-uniforms';
import type { Vec3Tuple } from '$lib/engine/shared/math';
import { ShaderManager } from '$lib/engine/shaders/manager';
import {
	BOLT,
	BOLT_CAPACITY,
	flashCurve,
	generateBolt,
	jaggedPath,
	LightningManager,
	STORM,
	StormController,
	STRIKE_DURATION,
	voxelizePaths,
	writeBoltMatrices,
	type StormOptions
} from './lightning';

import { CITADEL_BOUNDS } from './citadel';

vi.mock('@babylonjs/lite', () => import('$lib/test/lite-mock'));

const START: Vec3Tuple = [0, 28, 0];
const END: Vec3Tuple = [0, 0, 0];

describe('jaggedPath', () => {
	it('keeps the endpoints and subdivides 2^depth times', () => {
		const path = jaggedPath(START, END, 4, 0.2, seededRandom(1));

		expect(path).toHaveLength(17);
		expect(path[0]).toEqual(START);
		expect(path.at(-1)).toEqual(END);
	});

	it('is straight with zero roughness', () => {
		const path = jaggedPath(START, END, 3, 0, seededRandom(1));
		for (const [x, , z] of path) expect([x, z]).toEqual([0, 0]);
	});

	it('wanders sideways with roughness', () => {
		const path = jaggedPath(START, END, 5, 0.3, seededRandom(2));
		expect(Math.max(...path.map(([x]) => Math.abs(x)))).toBeGreaterThan(0.5);
	});
});

describe('voxelizePaths', () => {
	it('fills a segment with grid-snapped voxels and no duplicates', () => {
		const voxels = voxelizePaths(
			[
				[
					[0, 0, 0],
					[0, 2, 0]
				]
			],
			0.5
		);
		expect(voxels.map(([, y]) => y)).toEqual([0, 0.5, 1, 1.5, 2]);
	});

	it('de-duplicates across paths but never joins them', () => {
		const voxels = voxelizePaths(
			[
				[
					[0, 0, 0],
					[0, 1, 0]
				],
				[
					[0, 1, 0],
					[0, 1, 0]
				],
				[
					[10, 0, 0],
					[10, 1, 0]
				]
			],
			1
		);
		expect(voxels).toEqual([
			[0, 0, 0],
			[0, 1, 0],
			[10, 0, 0],
			[10, 1, 0]
		]);
	});
});

describe('generateBolt', () => {
	it('connects the cloud to the impact point', () => {
		const voxels = generateBolt(START, END, seededRandom(3));
		const ys = voxels.map(([, y]) => y);

		expect(Math.max(...ys)).toBeCloseTo(START[1], 0);
		expect(Math.min(...ys)).toBeLessThanOrEqual(END[1] + BOLT.voxelSize);
		expect(voxels.length).toBeGreaterThan(START[1] / BOLT.voxelSize);
	});

	it('adds branches', () => {
		const random = () => 0.5;
		const plain = generateBolt(START, END, random, { ...BOLT, branches: 0 });
		const branched = generateBolt(START, END, random, { ...BOLT, branches: 3 });
		expect(branched.length).toBeGreaterThan(plain.length);
	});

	it('fits within the GPU pool for a typical strike', () => {
		const voxels = generateBolt([5, STORM.cloudBaseY, 12], [-60, -2, 20], seededRandom(9));
		expect(voxels.length).toBeLessThan(BOLT_CAPACITY);
	});
});

describe('writeBoltMatrices', () => {
	it('writes scaled matrices and caps at the buffer capacity', () => {
		const out = new Float32Array(2 * 16);
		const count = writeBoltMatrices(
			[
				[1, 2, 3],
				[4, 5, 6],
				[7, 8, 9]
			],
			0.4,
			out
		);

		expect(count).toBe(2);
		expect(out[0]).toBeCloseTo(0.4);
		expect(Array.from(out.subarray(28, 31))).toEqual([4, 5, 6]);
	});
});

describe('flashCurve', () => {
	it('is dark outside the strike', () => {
		expect(flashCurve(-0.1)).toBe(0);
		expect(flashCurve(STRIKE_DURATION)).toBe(0);
	});

	it('peaks at full brightness when the strike begins', () => {
		expect(flashCurve(0)).toBe(1);
	});

	it('flickers with return strokes', () => {
		expect(flashCurve(0.18)).toBeLessThan(flashCurve(0.19));
		expect(flashCurve(0.08)).toBeLessThan(flashCurve(0.09));
	});

	it('stays within [0, 1]', () => {
		for (let t = 0; t < STRIKE_DURATION; t += 0.01) {
			expect(flashCurve(t)).toBeGreaterThanOrEqual(0);
			expect(flashCurve(t)).toBeLessThanOrEqual(1);
		}
	});
});

describe('StormController', () => {
	const options: StormOptions = { ...STORM, minInterval: 1, maxInterval: 1 };

	it('waits for the interval, then strikes exactly once', () => {
		const storm = new StormController(options, seededRandom(4));

		expect(storm.update(0.9)).toBeNull();
		const strike = storm.update(0.2);

		expect(strike).not.toBeNull();
		expect(storm.current).toBe(strike);
		expect(storm.update(0.01)).toBeNull();
	});

	it('flashes during the strike and goes dark after it', () => {
		const storm = new StormController(options, seededRandom(4));
		storm.update(1);
		expect(storm.state.flash).toBe(1);

		storm.update(STRIKE_DURATION);

		expect(storm.current).toBeNull();
		expect(storm.state.flash).toBe(0);
	});

	it('lights from above the impact point', () => {
		const storm = new StormController(options, seededRandom(4));
		const strike = storm.update(1)!;

		expect(storm.state.position[0]).toBe(strike.end[0]);
		expect(storm.state.position[2]).toBe(strike.end[2]);
		expect(storm.state.position[1]).toBeGreaterThan(strike.end[1]);
	});

	it('strikes the tower when the roll favours it', () => {
		const target: [number, number, number] = [9, 20, 0];
		const towerTarget = vi.fn(() => target);
		const storm = new StormController({ ...options, towerChance: 1, towerTarget }, seededRandom(4));
		const strike = storm.update(1)!;

		expect(strike.target).toBe('tower');
		expect(strike.end).toEqual(target);
		expect(strike.start[1]).toBe(options.cloudBaseY);
		expect(strike.start[1]).toBeGreaterThan(strike.end[1]);
	});

	it('by default hits a lightning rod on the structures, below the cloud ceiling', () => {
		const storm = new StormController({ ...options, towerChance: 1 }, seededRandom(6));
		const strike = storm.update(1)!;
		expect(strike.end[1]).toBeLessThan(options.cloudBaseY);
		expect(Math.abs(strike.end[0])).toBeLessThanOrEqual(CITADEL_BOUNDS.maxX);
		expect(Math.abs(strike.end[2])).toBeLessThanOrEqual(CITADEL_BOUNDS.maxZ);
	});

	it('otherwise strikes open water in a ring around the tower', () => {
		const storm = new StormController({ ...options, towerChance: 0 }, seededRandom(4));
		const strike = storm.update(1)!;

		expect(strike.target).toBe('ocean');
		const radius = Math.hypot(strike.end[0] - options.pivot[0], strike.end[2] - options.pivot[1]);
		expect(radius).toBeGreaterThanOrEqual(options.minRadius);
		expect(radius).toBeLessThanOrEqual(options.maxRadius);
		expect(strike.end[1]).toBe(-2);
	});

	it('schedules the next strike after one ends', () => {
		const storm = new StormController(options, seededRandom(4));
		storm.update(1);
		storm.update(STRIKE_DURATION);

		expect(storm.update(1.01)).not.toBeNull();
	});
});

describe('LightningManager', () => {
	const setup = () => {
		const scene = createFakeScene();
		const shaders = new ShaderManager();
		const controller = new StormController(
			{ ...STORM, minInterval: 1, maxInterval: 1 },
			seededRandom(8)
		);
		const lightning = new LightningManager({ scene, shaders, controller, random: seededRandom(9) });
		const mesh = vi.mocked(addToScene).mock.calls[0][1] as Mesh;
		const options = vi.mocked(createShaderMaterial).mock.calls[0][0];
		const material = vi.mocked(createShaderMaterial).mock.results[0].value;
		return { scene, shaders, controller, lightning, mesh, options, material };
	};

	it('pre-sizes an empty bolt pool', () => {
		const { mesh, shaders, options } = setup();

		expect(setThinInstances).toHaveBeenCalledWith(mesh, expect.any(Float32Array), BOLT_CAPACITY);
		expect(setThinInstanceCount).toHaveBeenLastCalledWith(mesh, 0);
		expect(undeclaredUniforms(shaders.get('bolt'), options.uniforms)).toEqual([]);
	});

	it('shows a bolt for the strike and hides it afterwards', () => {
		const { lightning, mesh, material } = setup();

		lightning.update(1);
		const shown = vi.mocked(setThinInstanceCount).mock.lastCall![1];
		expect(shown).toBeGreaterThan(0);
		expect(setShaderFloat).toHaveBeenLastCalledWith(material, 'intensity', 1);

		lightning.update(STRIKE_DURATION);
		expect(setThinInstanceCount).toHaveBeenLastCalledWith(mesh, 0);
		expect(setShaderFloat).toHaveBeenLastCalledWith(material, 'intensity', 0);
	});

	it('shares its storm state with the rest of the scene', () => {
		const { lightning, controller } = setup();
		expect(lightning.storm).toBe(controller.state);
	});

	it('removes the bolt mesh on dispose', () => {
		const { scene, lightning, mesh } = setup();
		lightning.dispose();
		expect(removeFromScene).toHaveBeenCalledWith(scene, mesh);
	});
});
