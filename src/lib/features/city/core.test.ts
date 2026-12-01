import { describe, expect, it, vi } from 'vitest';
import {
	addToScene,
	createBox,
	createStandardMaterial,
	removeFromScene,
	setThinInstances,
	type Mesh
} from '@babylonjs/lite';
import { createFakeScene } from '$lib/test/lite-mock';
import {
	CORE_RADIUS,
	CoreManager,
	generateCoreVoxels,
	writeCoreMatrices,
	type CoreVoxel
} from './core';

vi.mock('@babylonjs/lite', () => import('$lib/test/lite-mock'));

/** Translation component of instance `i`. */
const translation = (m: Float32Array, i: number) =>
	Array.from(m.subarray(i * 16 + 12, i * 16 + 15));

describe('generateCoreVoxels', () => {
	it('keeps every voxel inside the radius', () => {
		const voxels = generateCoreVoxels(2, 0.5, () => 0);
		expect(voxels.length).toBeGreaterThan(0);
		for (const { base } of voxels) expect(Math.hypot(...base)).toBeLessThanOrEqual(2);
	});

	it('culls candidates when the random roll is above 0.85', () => {
		expect(generateCoreVoxels(1, 0.5, () => 0.9)).toHaveLength(0);
		expect(generateCoreVoxels(1, 0.5, () => 0.85).length).toBeGreaterThan(0);
	});

	it('derives scale and phase offset from the random source', () => {
		const [voxel] = generateCoreVoxels(1, 0.5, () => 0.5);
		expect(voxel.scale).toBeCloseTo(1.05);
		expect(voxel.offset).toBe(50);
	});

	it('defaults to the core radius', () => {
		const voxels = generateCoreVoxels(undefined, undefined, () => 0);
		const furthest = Math.max(...voxels.map(({ base }) => Math.hypot(...base)));
		expect(furthest).toBeLessThanOrEqual(CORE_RADIUS);
	});
});

describe('writeCoreMatrices', () => {
	const voxel = (base: [number, number, number], offset = 0, scale = 1): CoreVoxel => ({
		base,
		offset,
		scale
	});

	it('places voxels at their base position at time zero with no phase offset', () => {
		const out = writeCoreMatrices([voxel([0, 1, 0])], 0, new Float32Array(16));
		expect(translation(out, 0)[0]).toBeCloseTo(0);
		expect(translation(out, 0)[1]).toBeCloseTo(1);
		expect(translation(out, 0)[2]).toBeCloseTo(0);
	});

	it('spins positions around the Y axis', () => {
		const p = voxel([1, 0, 0]);
		const angle = 0.8; // dist * 0.8 at time 0
		const out = writeCoreMatrices([p], 0, new Float32Array(16));
		const [x, , z] = translation(out, 0);
		expect(x).toBeCloseTo(Math.cos(angle));
		expect(z).toBeCloseTo(Math.sin(angle));
	});

	it('keeps the centre voxel centred while it breathes', () => {
		const out = new Float32Array(16);
		for (const t of [0, 0.5, 3.7]) {
			writeCoreMatrices([voxel([0, 0, 0])], t, out);
			const [x, y, z] = translation(out, 0);
			expect(Math.hypot(x, z)).toBeCloseTo(0);
			expect(Math.abs(y)).toBeLessThanOrEqual(0.05 + 1e-6);
		}
	});

	it('writes one matrix per voxel', () => {
		const out = writeCoreMatrices(
			[voxel([1, 0, 0]), voxel([0, 1, 0]), voxel([0, 0, 1])],
			1,
			new Float32Array(48)
		);
		for (let i = 0; i < 3; i++) expect(out[i * 16 + 15]).toBe(1);
	});
});

describe('CoreManager', () => {
	it('builds an emissive, thin-instanced voxel core at the given position', () => {
		const scene = createFakeScene();
		new CoreManager({ scene, position: { x: 1, y: 2, z: 3 }, id: 'core' });
		const mesh = vi.mocked(createBox).mock.results[0].value as unknown as Mesh;
		const material = vi.mocked(createStandardMaterial).mock.results[0].value;

		expect(mesh.name).toBe('core');
		expect([mesh.position.x, mesh.position.y, mesh.position.z]).toEqual([1, 2, 3]);
		expect(material.emissiveColor).toEqual([0.08, 0.8, 0.25]);
		expect(mesh.material).toBe(material);
		expect(setThinInstances).toHaveBeenCalledWith(
			mesh,
			expect.any(Float32Array),
			expect.any(Number)
		);
		expect(addToScene).toHaveBeenCalledWith(scene, mesh);
	});

	it('re-submits the same matrix buffer every update and removes the mesh on dispose', () => {
		const scene = createFakeScene();
		const core = new CoreManager({ scene, position: { x: 0, y: 0, z: 0 }, id: 'core' });
		const [mesh, buffer, count] = vi.mocked(setThinInstances).mock.calls[0];

		core.update(0.016);
		core.dispose();

		expect(setThinInstances).toHaveBeenLastCalledWith(mesh, buffer, count);
		expect(removeFromScene).toHaveBeenCalledWith(scene, mesh);
	});
});
