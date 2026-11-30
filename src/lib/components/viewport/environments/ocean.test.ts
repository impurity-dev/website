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
import { declaredUniforms, referencedFields } from '$lib/test/shader-uniforms';
import { ShaderManager } from '../shaders/manager';
import { VoxelManager } from '../voxels/manager';
import { buildOceanGrid, OCEAN_GLOW, OceanManager } from './ocean';

vi.mock('@babylonjs/lite', () => import('$lib/test/lite-mock'));

describe('buildOceanGrid', () => {
	it('lays out (2 * size)² translation matrices spaced on the XZ plane', () => {
		const { matrices, count } = buildOceanGrid(2, 1.5);

		expect(count).toBe(16);
		expect(matrices).toHaveLength(16 * 16);

		const positions = Array.from({ length: count }, (_, i) =>
			Array.from(matrices.subarray(i * 16 + 12, i * 16 + 15))
		);
		expect(positions[0]).toEqual([-3, 0, -3]);
		expect(positions[1]).toEqual([-3, 0, -1.5]);
		expect(positions[count - 1]).toEqual([1.5, 0, 1.5]);
		expect(positions.every(([, y]) => y === 0)).toBe(true);
	});

	it('writes identity rotation/scale for every instance', () => {
		const { matrices, count } = buildOceanGrid(1, 1);
		for (let i = 0; i < count; i++) {
			const m = matrices.subarray(i * 16, i * 16 + 16);
			expect([m[0], m[5], m[10], m[15]]).toEqual([1, 1, 1, 1]);
		}
	});

	it('handles an empty grid', () => {
		expect(buildOceanGrid(0, 1).count).toBe(0);
	});
});

describe('OceanManager', () => {
	const setup = () => {
		const scene = createFakeScene();
		const shaders = new ShaderManager();
		const ocean = new OceanManager({
			scene,
			shaders,
			voxelManager: new VoxelManager({ engine: scene.surface.engine }),
			size: 3,
			spacing: 1.2
		});
		const voxel = vi.mocked(addToScene).mock.calls[0][1] as Mesh;
		const options = vi.mocked(createShaderMaterial).mock.calls[0][0];
		return { scene, shaders, ocean, voxel, options };
	};

	it('creates a thin-instanced voxel grid with the ocean shader and adds it to the scene', () => {
		const { scene, voxel, options } = setup();

		expect(voxel.name).toBe('ocean');
		expect(voxel.material).toBe(vi.mocked(createShaderMaterial).mock.results[0].value);
		expect(options).toMatchObject({ name: 'ocean', attributes: ['position', 'normal'] });
		expect(setThinInstances).toHaveBeenCalledWith(voxel, expect.any(Float32Array), 36);
		expect(addToScene).toHaveBeenCalledWith(scene, voxel);
	});

	it('declares every uniform the WGSL reads', () => {
		const { shaders, options } = setup();
		const { vertexSource, fragmentSource } = shaders.get('ocean');
		const declared = declaredUniforms(options.uniforms);

		for (const source of [vertexSource, fragmentSource]) {
			for (const name of referencedFields(source, 'shaderUniforms'))
				expect(declared).toContain(name);
			for (const name of referencedFields(source, 'shaderSystem')) expect(declared).toContain(name);
		}
	});

	it('seeds glow colours as uniform defaults', () => {
		const { options } = setup();
		expect(options.uniforms).toEqual(
			expect.arrayContaining(
				Object.entries(OCEAN_GLOW).map(([name, value]) =>
					expect.objectContaining({ name, type: 'vec3<f32>', defaultValue: value })
				)
			)
		);
	});

	it('accumulates time into the shader on update', () => {
		const { ocean } = setup();
		const material = vi.mocked(createShaderMaterial).mock.results[0].value;

		ocean.update(0.5);
		ocean.update(0.25);

		expect(setShaderFloat).toHaveBeenNthCalledWith(1, material, 'time', 0.5);
		expect(setShaderFloat).toHaveBeenNthCalledWith(2, material, 'time', 0.75);
	});

	it('removes the voxel from the scene on dispose', () => {
		const { scene, ocean, voxel } = setup();

		ocean.dispose();

		expect(removeFromScene).toHaveBeenCalledWith(scene, voxel);
	});
});
