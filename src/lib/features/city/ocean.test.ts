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
import { createStormState } from './storm';
import { footprintUniforms } from './citadel';
import { ShaderManager } from '$lib/engine/shaders/manager';
import { VoxelManager } from '$lib/engine/voxels/manager';
import { APRON_SCALE, buildOcean, buildOceanGrid, OceanManager } from './ocean';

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

describe('buildOcean', () => {
	const { matrices, count } = buildOcean(8, 1);
	const cells = Array.from({ length: count }, (_, i) => {
		const m = matrices.subarray(i * 16, i * 16 + 16);
		return { x: m[12], z: m[14], width: m[0], top: m[13] + m[5] / 2 };
	});

	it('reaches APRON_SCALE times further than the inner grid', () => {
		const edge = Math.max(...cells.map((c) => c.x + c.width / 2));
		expect(edge).toBeCloseTo(8 * APRON_SCALE - 0.5);
	});

	it('covers the whole area exactly once, with level tops', () => {
		const area = cells.reduce((sum, c) => sum + c.width * c.width, 0);
		expect(area).toBe((2 * 8 * APRON_SCALE) ** 2);
		expect(cells.every((c) => c.top === 0.5)).toBe(true);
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
			size: 4,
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
		expect(setThinInstances).toHaveBeenCalledWith(
			voxel,
			expect.any(Float32Array),
			buildOcean(4, 1.2).count
		);
		expect(addToScene).toHaveBeenCalledWith(scene, voxel);
	});

	it('declares every uniform the WGSL reads', () => {
		const { shaders, options } = setup();
		expect(undeclaredUniforms(shaders.get('ocean'), options.uniforms)).toEqual([]);
	});

	it('knows where the cathedral stands', () => {
		const { options } = setup();
		for (const uniform of footprintUniforms()) expect(options.uniforms).toContainEqual(uniform);
	});

	it('accumulates time and forwards the storm flash on update', () => {
		const { ocean } = setup();
		const material = vi.mocked(createShaderMaterial).mock.results[0].value;
		const storm = { ...createStormState(), flash: 0.8 };

		ocean.update(0.5, storm);
		ocean.update(0.25, storm);

		expect(setShaderFloat).toHaveBeenCalledWith(material, 'time', 0.5);
		expect(setShaderFloat).toHaveBeenCalledWith(material, 'time', 0.75);
		expect(setShaderFloat).toHaveBeenCalledWith(material, 'flash', 0.8);
	});

	it('removes the voxel from the scene on dispose', () => {
		const { scene, ocean, voxel } = setup();

		ocean.dispose();

		expect(removeFromScene).toHaveBeenCalledWith(scene, voxel);
	});
});
