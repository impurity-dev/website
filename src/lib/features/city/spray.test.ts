import { describe, expect, it, vi } from 'vitest';
import {
	addToScene,
	createShaderMaterial,
	removeFromScene,
	setShaderFloat,
	setThinInstanceColors,
	setThinInstances,
	type Mesh
} from '@babylonjs/lite';
import { createFakeScene } from '$lib/test/lite-mock';
import { seededRandom } from '$lib/test/random';
import { undeclaredUniforms } from '$lib/test/shader-uniforms';
import { ShaderManager } from '$lib/engine/shaders/manager';
import { CITADEL, shelfHeight, shoreDistance } from './citadel';
import { generateSprayEmitters, SPRAY_COUNT, SprayManager } from './spray';
import { createStormState } from './storm';

vi.mock('@babylonjs/lite', () => import('$lib/test/lite-mock'));

describe('generateSprayEmitters', () => {
	const { matrices, colors, count } = generateSprayEmitters(500, seededRandom(7));
	it('creates the requested number of emitters', () => {
		expect(count).toBe(500);
		expect(matrices).toHaveLength(500 * 16);
		expect(colors).toHaveLength(500 * 4);
	});

	it('places every emitter where the sea meets the rock, throwing outward', () => {
		for (let i = 0; i < count; i++) {
			const x = matrices[i * 16 + 12];
			const z = matrices[i * 16 + 14];
			const [nx, nz] = colors.subarray(i * 4, i * 4 + 2);
			expect(Math.hypot(nx, nz)).toBeCloseTo(1);
			// thrown straight away from the footing it surrounds
			const outward = CITADEL.footprint.some((f) => {
				const reach = Math.hypot(x - f.x, z - f.z);
				return Math.abs((x - f.x) * nx + (z - f.z) * nz - reach) < 0.01;
			});
			expect(outward).toBe(true);
			expect(shoreDistance(x, z)).toBeGreaterThan(0);
			expect(shelfHeight(Math.round(x), Math.round(z)) ?? -9).toBeLessThanOrEqual(2);
		}
	});

	it('surrounds the whole cathedral', () => {
		const quadrants = new Set<string>();
		for (let i = 0; i < count; i++) {
			quadrants.add(`${Math.sign(colors[i * 4])},${Math.sign(colors[i * 4 + 1])}`);
		}
		expect(quadrants.size).toBe(4);
	});

	it('packs seed and speed lane in [0, 1)', () => {
		for (let i = 0; i < count; i++) {
			for (const v of [colors[i * 4 + 2], colors[i * 4 + 3]]) {
				expect(v).toBeGreaterThanOrEqual(0);
				expect(v).toBeLessThan(1);
			}
		}
	});

	it('is deterministic for a given random source', () => {
		const a = generateSprayEmitters(20, seededRandom(3));
		const b = generateSprayEmitters(20, seededRandom(3));
		expect(a.matrices).toEqual(b.matrices);
		expect(a.colors).toEqual(b.colors);
	});
});

describe('SprayManager', () => {
	it('builds GPU-animated spray around the monolith', () => {
		const scene = createFakeScene();
		const shaders = new ShaderManager();
		const spray = new SprayManager({ scene, shaders });
		const mesh = vi.mocked(addToScene).mock.calls[0][1] as Mesh;
		const options = vi.mocked(createShaderMaterial).mock.calls[0][0];
		const material = vi.mocked(createShaderMaterial).mock.results[0].value;

		expect(setThinInstances).toHaveBeenCalledWith(mesh, expect.any(Float32Array), SPRAY_COUNT);
		expect(setThinInstanceColors).toHaveBeenCalledWith(mesh, expect.any(Float32Array));
		expect(undeclaredUniforms(shaders.get('spray'), options.uniforms)).toEqual([]);

		spray.update(1, createStormState());
		spray.dispose();

		expect(setShaderFloat).toHaveBeenCalledWith(material, 'time', 1);
		expect(removeFromScene).toHaveBeenCalledWith(scene, mesh);
	});
});
