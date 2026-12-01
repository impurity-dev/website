import { describe, expect, it, vi } from 'vitest';
import {
	addToScene,
	createShaderMaterial,
	removeFromScene,
	setShaderFloat,
	setThinInstanceColors,
	setThinInstanceCount,
	setThinInstances,
	type Mesh
} from '@babylonjs/lite';
import { createFakeScene } from '$lib/test/lite-mock';
import { undeclaredUniforms } from '$lib/test/shader-uniforms';
import { ShaderManager } from '../shaders/manager';
import { Motion, packVoxels, VoxelField } from './voxel-field';

vi.mock('@babylonjs/lite', () => import('$lib/test/lite-mock'));

describe('packVoxels', () => {
	it('packs translation, per-axis scale, colour and emission', () => {
		const { matrices, colors, count } = packVoxels([
			{ p: [1, 2, 3], c: [0.1, 0.2, 0.3] },
			{ p: [4, 5, 6], s: [2, 3, 4], c: [1, 0, 0], e: 2.5 }
		]);
		expect(count).toBe(2);
		expect([matrices[0], matrices[5], matrices[10], matrices[15]]).toEqual([1, 1, 1, 1]);
		expect(Array.from(matrices.subarray(12, 15))).toEqual([1, 2, 3]);
		expect([matrices[16], matrices[21], matrices[26]]).toEqual([2, 3, 4]);
		expect(Array.from(colors.subarray(0, 4)).map((v) => +v.toFixed(3))).toEqual([0.1, 0.2, 0.3, 0]);
		expect(Array.from(colors.subarray(4, 8))).toEqual([1, 0, 0, 2.5]);
	});

	it("hides motion parameters in the matrix's spare fourth row", () => {
		const { matrices } = packVoxels([
			{ p: [0, 0, 0], s: 1, c: [1, 1, 1], m: Motion.Ring, p1: 9, p2: 80 }
		]);
		expect([matrices[3], matrices[7], matrices[11]]).toEqual([Motion.Ring, 9, 80]);
	});

	it('defaults to static motion', () => {
		const { matrices } = packVoxels([{ p: [0, 0, 0], c: [1, 1, 1] }]);
		expect([matrices[3], matrices[7], matrices[11]]).toEqual([0, 0, 0]);
	});
});

describe('VoxelField', () => {
	const setup = () => {
		const scene = createFakeScene();
		const shaders = new ShaderManager();
		const field = new VoxelField({
			scene,
			shaders,
			name: 'test',
			voxels: [
				{ p: [0, 0, 0], c: [1, 1, 1] },
				{ p: [1, 0, 0], c: [1, 1, 1], e: 2 }
			],
			look: { accent: [1, 0, 0], origin: [0, 5, 0], breath: 0.05, fogScale: 0.7 }
		});
		const mesh = vi.mocked(addToScene).mock.calls[0][1] as Mesh;
		const options = vi.mocked(createShaderMaterial).mock.calls[0][0];
		const material = vi.mocked(createShaderMaterial).mock.results[0].value;
		return { scene, shaders, field, mesh, options, material };
	};

	it('uploads instance matrices and colours once', () => {
		const { field, mesh } = setup();
		expect(field.count).toBe(2);
		expect(setThinInstances).toHaveBeenCalledWith(mesh, expect.any(Float32Array), 2);
		expect(setThinInstanceColors).toHaveBeenCalledWith(mesh, expect.any(Float32Array));
	});

	it('sends colours again whenever it is shown, in case it was synced while hidden', () => {
		const { field, mesh } = setup();
		vi.mocked(setThinInstanceColors).mockClear();

		field.setActive(false);
		expect(setThinInstanceColors).not.toHaveBeenCalled();

		field.setActive(true);
		expect(setThinInstanceColors).toHaveBeenCalledWith(mesh, expect.any(Float32Array));
	});

	it('declares every uniform the voxel shader reads, seeded from the look', () => {
		const { shaders, options } = setup();
		expect(undeclaredUniforms(shaders.get('voxel'), options.uniforms)).toEqual([]);
		expect(options.uniforms).toContainEqual(
			expect.objectContaining({ name: 'origin', defaultValue: [0, 5, 0] })
		);
	});

	it('hides and shows by changing only the instance count', () => {
		const { field, mesh } = setup();
		field.setActive(false);
		expect(setThinInstanceCount).toHaveBeenLastCalledWith(mesh, 0);
		field.setActive(true);
		expect(setThinInstanceCount).toHaveBeenLastCalledWith(mesh, 2);
	});

	it('advances time and removes itself on dispose', () => {
		const { scene, field, mesh, material } = setup();
		field.update(0.5);
		field.update(0.5);
		field.dispose();
		expect(setShaderFloat).toHaveBeenLastCalledWith(material, 'time', 1);
		expect(removeFromScene).toHaveBeenCalledWith(scene, mesh);
	});
});
