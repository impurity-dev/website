import { describe, expect, it, vi } from 'vitest';
import {
	createShaderMaterial,
	setShaderFloat,
	setThinInstanceCount,
	setThinInstances,
	addToScene,
	type Mesh
} from '@babylonjs/lite';
import { createFakeScene } from '$lib/test/lite-mock';
import { undeclaredUniforms } from '$lib/test/shader-uniforms';
import { ShaderManager } from '$lib/engine/shaders/manager';
import {
	archApex,
	archOutline,
	insideArch,
	PORTAL_ARCH,
	PortalVortex,
	vortexCells
} from './portal';

vi.mock('@babylonjs/lite', () => import('$lib/test/lite-mock'));

describe('gothic arch', () => {
	const arch = { halfWidth: 2, spring: 4, eye: 4 };

	it('has its point at spring + w√3', () => {
		expect(archApex(arch)).toBeCloseTo(4 + 2 * Math.sqrt(3));
	});

	it('is a rectangle below the spring and pointed above', () => {
		expect(insideArch(1.9, 3.9, arch)).toBe(true);
		expect(insideArch(1.9, 5, arch)).toBe(false);
		expect(insideArch(0, archApex(arch) - 0.05, arch)).toBe(true);
		expect(insideArch(0, archApex(arch) + 0.05, arch)).toBe(false);
		expect(insideArch(0, -0.1, arch)).toBe(false);
		expect(insideArch(2.1, 1, arch)).toBe(false);
	});

	it('outlines the jambs and both arcs up to the point', () => {
		const outline = archOutline(arch, 0.5);
		expect(outline).toContainEqual([-2, 0]);
		expect(outline).toContainEqual([2, 0]);
		const top = outline.reduce((a, b) => (b[1] > a[1] ? b : a));
		expect(top[0]).toBeCloseTo(0);
		expect(top[1]).toBeCloseTo(archApex(arch));
	});

	it('fills the vortex with cells only inside the arch', () => {
		const cells = vortexCells(arch, 0.5);
		expect(cells.length).toBeGreaterThan(20);
		for (const [u, v] of cells) expect(insideArch(u, v, arch)).toBe(true);
	});
});

describe('PortalVortex', () => {
	const setup = () => {
		const scene = createFakeScene();
		const shaders = new ShaderManager();
		const portal = new PortalVortex({
			scene,
			shaders,
			id: 'skills',
			sill: [-50, 3, 0],
			normal: [-1, 0, 0],
			accent: [0, 1, 0]
		});
		const mesh = vi.mocked(addToScene).mock.calls[0][1] as Mesh;
		const options = vi.mocked(createShaderMaterial).mock.calls[0][0];
		const material = vi.mocked(createShaderMaterial).mock.results[0].value;
		return { shaders, portal, mesh, options, material };
	};

	it('fills its arch with vortex voxels and declares every uniform it reads', () => {
		const { shaders, mesh, options } = setup();
		expect(setThinInstances).toHaveBeenCalledWith(
			mesh,
			expect.any(Float32Array),
			vortexCells(PORTAL_ARCH, 0.42).length
		);
		expect(undeclaredUniforms(shaders.get('portal'), options.uniforms)).toEqual([]);
	});

	it('spins up quickly when charged, and settles again', () => {
		const { portal, material } = setup();
		portal.charge(true);
		portal.update(0.1);
		expect(portal.charged).toBeGreaterThan(0);
		portal.update(1);
		expect(portal.charged).toBe(1);
		expect(setShaderFloat).toHaveBeenCalledWith(material, 'energy', 1);
		portal.charge(false);
		portal.update(1);
		expect(portal.charged).toBe(0);
	});

	it('stirs part of the way when reached for, without losing a charge', () => {
		const { portal } = setup();
		portal.wake(0.6);
		portal.update(1);
		expect(portal.charged).toBeCloseTo(0.6);
		portal.charge(true);
		portal.update(1);
		portal.wake(0);
		portal.update(1);
		expect(portal.charged).toBe(1);
	});

	it('hides by instance count', () => {
		const { portal, mesh } = setup();
		portal.setActive(false);
		expect(setThinInstanceCount).toHaveBeenLastCalledWith(mesh, 0);
	});
});
