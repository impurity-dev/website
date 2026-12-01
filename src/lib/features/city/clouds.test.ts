import { describe, expect, it, vi } from 'vitest';
import {
	addToScene,
	createShaderMaterial,
	removeFromScene,
	setShaderFloat,
	setThinInstances,
	type Mesh
} from '@babylonjs/lite';
import { createFakeScene } from '$lib/test/lite-mock';
import { undeclaredUniforms } from '$lib/test/shader-uniforms';
import { ShaderManager } from '$lib/engine/shaders/manager';
import { CloudManager, CLOUDS, generateCloudVoxels, type CloudOptions } from './clouds';
import { createStormState } from './storm';

vi.mock('@babylonjs/lite', () => import('$lib/test/lite-mock'));

const small: CloudOptions = { ...CLOUDS, extent: 30 };

const translations = (matrices: Float32Array, count: number) =>
	Array.from({ length: count }, (_, i) => Array.from(matrices.subarray(i * 16 + 12, i * 16 + 15)));

describe('generateCloudVoxels', () => {
	const { matrices, count, columns } = generateCloudVoxels(CLOUDS);
	const voxels = translations(matrices, count);

	it('covers most of the sky tile', () => {
		const covered = new Set(voxels.map(([x, , z]) => `${x},${z}`));
		expect(covered.size / (columns * columns)).toBeGreaterThan(0.65);
	});

	it('keeps to the tile and hangs around the cloud base', () => {
		for (const [x, y, z] of voxels) {
			expect(x).toBeGreaterThanOrEqual(-CLOUDS.extent);
			expect(x).toBeLessThan(CLOUDS.extent);
			expect(z).toBeGreaterThanOrEqual(-CLOUDS.extent);
			expect(z).toBeLessThan(CLOUDS.extent);
			expect(y).toBeGreaterThanOrEqual(CLOUDS.baseY - 2 * CLOUDS.voxelSize);
			expect(y).toBeLessThan(CLOUDS.baseY + CLOUDS.maxThickness * CLOUDS.voxelSize);
		}
	});

	it('scales voxels to (just over) the grid step', () => {
		expect(matrices[0]).toBeCloseTo(CLOUDS.voxelSize * 1.02);
	});

	it('stays within a sensible voxel budget', () => {
		expect(count).toBeGreaterThan(2000);
		expect(count).toBeLessThan(25_000);
	});

	it('is deterministic for a seed and changes with it', () => {
		expect(generateCloudVoxels(small).matrices).toEqual(generateCloudVoxels(small).matrices);
		expect(generateCloudVoxels({ ...small, seed: 99 }).matrices).not.toEqual(
			generateCloudVoxels(small).matrices
		);
	});

	it('covers less sky with a higher threshold', () => {
		expect(generateCloudVoxels({ ...small, threshold: 0.6 }).count).toBeLessThan(
			generateCloudVoxels(small).count
		);
	});
});

describe('CloudManager', () => {
	it('adds a camera-wrapped cloud ceiling that the storm lights', () => {
		const scene = createFakeScene();
		const shaders = new ShaderManager();
		const clouds = new CloudManager({ scene, shaders, options: small });
		const mesh = vi.mocked(addToScene).mock.calls[0][1] as Mesh;
		const options = vi.mocked(createShaderMaterial).mock.calls[0][0];
		const material = vi.mocked(createShaderMaterial).mock.results[0].value;

		expect(setThinInstances).toHaveBeenCalledWith(
			mesh,
			expect.any(Float32Array),
			expect.any(Number)
		);
		expect(options.uniforms).toContain('cameraPosition');
		expect(options.uniforms).toContainEqual(
			expect.objectContaining({ name: 'cloudExtent', defaultValue: small.extent })
		);
		expect(undeclaredUniforms(shaders.get('clouds'), options.uniforms)).toEqual([]);

		clouds.update(2, { flash: 0.5, position: [1, 2, 3] });
		clouds.dispose();

		expect(setShaderFloat).toHaveBeenCalledWith(material, 'time', 2);
		expect(setShaderFloat).toHaveBeenCalledWith(material, 'flash', 0.5);
		expect(removeFromScene).toHaveBeenCalledWith(scene, mesh);
	});

	it('updates with a dark storm', () => {
		const clouds = new CloudManager({
			scene: createFakeScene(),
			shaders: new ShaderManager(),
			options: small
		});
		expect(() => clouds.update(0.016, createStormState())).not.toThrow();
	});
});
