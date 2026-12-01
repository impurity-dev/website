import { describe, expect, it, vi } from 'vitest';
import {
	addToScene,
	createShaderMaterial,
	setShaderFloat,
	setThinInstanceCount,
	setThinInstances,
	type Mesh
} from '@babylonjs/lite';
import { createFakeScene } from '$lib/test/lite-mock';
import { seededRandom } from '$lib/test/random';
import { undeclaredUniforms } from '$lib/test/shader-uniforms';
import { ShaderManager } from '$lib/engine/shaders/manager';
import { CITY, CityManager, generateCityVoxels, generateGrowth, packCity } from './city';
import { createStormState } from './storm';

vi.mock('@babylonjs/lite', () => import('$lib/test/lite-mock'));

describe('generateCityVoxels', () => {
	const voxels = generateCityVoxels(CITY, seededRandom(1));

	it('rings the cathedral with a bounded number of voxels', () => {
		expect(voxels.length).toBeGreaterThan(20_000);
		expect(voxels.length).toBeLessThan(300_000);
		// lumps and lean let a mass spill a little past its centre
		const radii = voxels.map(({ p: [x, , z] }) => Math.hypot(x, z));
		expect(radii.reduce((a, b) => Math.min(a, b))).toBeGreaterThan(CITY.nearby.minRadius - 20);
	});

	it('grows from below the waterline', () => {
		expect(voxels.reduce((low, { p }) => Math.min(low, p[1]), Infinity)).toBe(CITY.ground);
	});

	it('makes hollow, tapering masses rather than boxes', () => {
		const growth = generateGrowth([0, 0], 70, 14, CITY, seededRandom(3));
		const width = (y: number) =>
			Math.max(...growth.filter((v) => v[1] === y).map(([x]) => Math.abs(x)));
		const top = Math.max(...growth.map((v) => v[1]));
		expect(width(top)).toBeLessThan(width(CITY.ground));
		expect(growth.some(([x, y, z]) => x === 0 && y === CITY.ground && z === 0)).toBe(false);
	});

	it('gives each growth one seed and orders its blocks from foot to crown', () => {
		const growths = new Map<number, typeof voxels>();
		for (const v of voxels) {
			if (!growths.has(v.seed)) growths.set(v.seed, []);
			growths.get(v.seed)!.push(v);
		}
		expect(growths.size).toBe(CITY.growths + CITY.colossi + CITY.nearby.count);
		for (const blocks of growths.values()) {
			expect(new Set(blocks.map((b) => b.pace)).size).toBe(1);
			const rises = blocks.map((b) => b.rise);
			expect(Math.min(...rises)).toBe(0);
			expect(Math.max(...rises)).toBe(1);
		}
	});

	it('packs translation + scale, with lifecycle data in the spare row', () => {
		const { matrices, count } = packCity([{ p: [1, 2, 3], seed: 0.5, rise: 0.25, pace: 2 }], 2);
		expect(count).toBe(1);
		expect(matrices[0]).toBeCloseTo(1.92);
		expect([matrices[3], matrices[7], matrices[11], matrices[15]]).toEqual([0.5, 0.25, 2, 1]);
		expect(Array.from(matrices.subarray(12, 15))).toEqual([1, 2, 3]);
	});
});

describe('CityManager', () => {
	it('draws the skyline in one thin-instanced mesh', () => {
		const scene = createFakeScene();
		const shaders = new ShaderManager();
		const city = new CityManager({
			scene,
			shaders,
			options: { ...CITY, growths: 10, colossi: 1, nearby: { ...CITY.nearby, count: 2 } }
		});
		const mesh = vi.mocked(addToScene).mock.calls[0][1] as Mesh;
		const options = vi.mocked(createShaderMaterial).mock.calls[0][0];
		const material = vi.mocked(createShaderMaterial).mock.results[0].value;

		expect(setThinInstances).toHaveBeenCalledWith(
			mesh,
			expect.any(Float32Array),
			expect.any(Number)
		);
		expect(undeclaredUniforms(shaders.get('city'), options.uniforms)).toEqual([]);

		city.update(1, createStormState());
		city.setActive(false);

		expect(setShaderFloat).toHaveBeenCalledWith(material, 'time', 1);
		expect(setThinInstanceCount).toHaveBeenLastCalledWith(mesh, 0);
	});
});

describe('the way in', () => {
	it('keeps the water you cross clear of every growth', async () => {
		const { generateCityVoxels, CITY } = await import('./city');
		const { STATIONS } = await import('$lib/features/opening/approach');
		const voxels = generateCityVoxels(CITY, seededRandom(11));
		for (const { position } of STATIONS) {
			const near = voxels.filter(
				({ p }) => Math.hypot(p[0] - position[0], p[2] - position[2]) < 22
			);
			expect(near).toHaveLength(0);
		}
	});
});
