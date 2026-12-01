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
import { DESTINATIONS } from '$lib/content/locations';
import { ShaderManager } from '$lib/engine/shaders/manager';
import {
	CITADEL,
	CITADEL_BOUNDS,
	CitadelManager,
	citadelSdf,
	citadelStrikePoint,
	districtSdf,
	footprintUniforms,
	generateCitadelVoxels,
	generateShelfVoxels,
	shelfHeight,
	shoreDistance,
	towerSdf
} from './citadel';
import { createStormState } from './storm';

vi.mock('@babylonjs/lite', () => import('$lib/test/lite-mock'));

const { tower, eye, districts, gates, shelf, sill } = CITADEL;

describe('the watchtower', () => {
	it('rises from a shaft through the head that carries the eye to a needle', () => {
		expect(towerSdf(0, 20, 0)).toBeLessThan(0);
		expect(towerSdf(eye.x + 1, eye.y, 0)).toBeLessThan(0);
		expect(towerSdf(0, tower.spire - 2, 0)).toBeLessThan(0.5);
		expect(towerSdf(32, 66, 0)).toBeGreaterThan(0);
	});

	it('is colossal beside everything else', () => {
		const tallestDistrict = 36;
		expect(tower.spire).toBeGreaterThan(tallestDistrict * 6);
		expect(eye.y - eye.radius).toBeGreaterThan(tallestDistrict * 2);
		expect(CITADEL.footprint[0].radius).toBeGreaterThan(CITADEL.footprint[1].radius * 2);
	});

	it('holds the eye clear of everything between it and the viewer', () => {
		for (let x = -177; x < eye.x - 5; x += 1) {
			// the line from the establishing shot to the eye
			const t = (x + 179) / (eye.x + 179);
			expect(citadelSdf(x, 24 + (eye.y - 24) * t, -4 + 4 * t)).toBeGreaterThan(0);
		}
	});
});

describe('the districts', () => {
	it('has one for every destination, all within sight, in order from the left', () => {
		expect(districts).toHaveLength(DESTINATIONS.length);
		// angle across the view from the establishing shot: left is +Z
		const across = districts.map((d) => d.z / (d.x + 170));
		expect(across).toEqual([...across].sort((a, b) => b - a));
		across.slice(1).forEach((a, i) => expect(across[i] - a).toBeGreaterThan(0.1));
	});

	it('keeps its own ground, apart from the tower and its neighbours', () => {
		const footings = CITADEL.footprint;
		footings.forEach((a, i) =>
			footings.slice(i + 1).forEach((b) => {
				expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(a.radius + b.radius + 8);
			})
		);
	});

	it('opens a real gate in the front of each, with stone around and behind', () => {
		gates.forEach(({ face, z, arch }, i) => {
			expect(districtSdf(i, face + 0.6, sill + arch.eye, z)).toBeGreaterThan(0);
			expect(districtSdf(i, face + CITADEL.recess + 0.2, sill + 3, z)).toBeLessThan(0.5);
			expect(districtSdf(i, face + 1, sill + 2, z + arch.halfWidth + 1.6)).toBeLessThan(0.5);
		});
	});

	it('gives each a different skyline', () => {
		const outline = districts.map(({ x, z }, i) => {
			const rows: string[] = [];
			for (let y = 18; y < 36; y += 2) {
				let filled = '';
				for (let dz = -9; dz <= 9; dz += 3) {
					let hit = '.';
					for (let dx = -6; dx <= 9; dx++) if (districtSdf(i, x + dx, y, z + dz) < 0.5) hit = '#';
					filled += hit;
				}
				rows.push(filled);
			}
			return rows.join();
		});
		expect(new Set(outline).size).toBe(districts.length);
	});
});

describe('the rock everything grows from', () => {
	it('is level with the thresholds before the gates and has a stair into the sea', () => {
		for (const { face, z } of gates) {
			expect(shelfHeight(Math.floor(face) - 1, z)).toBe(shelf.top);
			const steps = [3, 6, 9, 12, 15].map((out) => shelfHeight(Math.floor(face - out), z)!);
			steps.forEach((h, i) => expect(h).toBeLessThanOrEqual(steps[i - 1] ?? shelf.top));
			expect(steps.at(-1)).toBeLessThanOrEqual(1);
		}
		expect(shelf.top + 0.5).toBe(sill);
	});

	it('leaves open water between the islands', () => {
		expect(shelfHeight(-70, 40) ?? -9).toBeLessThan(0);
		expect(shelfHeight(-60, -48) ?? -9).toBeLessThan(0);
	});

	it('only shows its surface, once', () => {
		const voxels = generateShelfVoxels();
		expect(Math.min(...voxels.map(([, y]) => y))).toBe(shelf.foot);
		expect(new Set(voxels.map((v) => v.join())).size).toBe(voxels.length);
	});
});

describe('generateCitadelVoxels', () => {
	const { matrices, count } = generateCitadelVoxels();

	it('is a hollow shell on whole numbers within bounds', () => {
		expect(count).toBeGreaterThan(10_000);
		expect(count).toBeLessThan(130_000);
		let top = 0;
		for (let i = 0; i < count; i++) {
			const [x, y, z] = matrices.subarray(i * 16 + 12, i * 16 + 15);
			expect(Number.isInteger(x) && Number.isInteger(y) && Number.isInteger(z)).toBe(true);
			expect(x >= CITADEL_BOUNDS.minX && x <= CITADEL_BOUNDS.maxX).toBe(true);
			expect(Math.abs(z)).toBeLessThanOrEqual(CITADEL_BOUNDS.maxZ);
			top = Math.max(top, y);
		}
		expect(top).toBeGreaterThan(tower.spire - 4);
	});
});

describe('sea + lightning helpers', () => {
	it('tells the sea where the footings are', () => {
		expect(footprintUniforms().map((u) => u.name)).toEqual(
			[0, 1, 2, 3, 4, 5].map((i) => `shore${i}`)
		);
		expect(shoreDistance(0, 0)).toBeLessThan(0);
		expect(shoreDistance(-30, 0)).toBeGreaterThan(5);
	});

	it('strikes rods on the structures below the given height', () => {
		const random = seededRandom(4);
		for (let i = 0; i < 40; i++) {
			const [x, y, z] = citadelStrikePoint(random, 45);
			expect(y).toBeLessThanOrEqual(45);
			expect(citadelSdf(x, y - 1, z)).toBeLessThan(2);
		}
	});
});

describe('CitadelManager', () => {
	const setup = () => {
		const scene = createFakeScene();
		const shaders = new ShaderManager();
		const citadel = new CitadelManager({ scene, shaders });
		const mesh = vi.mocked(addToScene).mock.calls[0][1] as Mesh;
		const options = vi.mocked(createShaderMaterial).mock.calls[0][0];
		const material = vi.mocked(createShaderMaterial).mock.results[0].value;
		return { scene, shaders, citadel, mesh, options, material };
	};

	it('adds the voxel citadel and declares every uniform its shader reads', () => {
		const { scene, shaders, mesh, options } = setup();
		expect(setThinInstances).toHaveBeenCalledWith(
			mesh,
			expect.any(Float32Array),
			generateCitadelVoxels().count
		);
		expect(addToScene).toHaveBeenCalledWith(scene, mesh);
		expect(undeclaredUniforms(shaders.get('monolith'), options.uniforms)).toEqual([]);
		expect(options.uniforms).toContainEqual(
			expect.objectContaining({
				name: 'rose',
				defaultValue: [CITADEL.eye.x, CITADEL.eye.y, 0, CITADEL.eye.radius]
			})
		);
	});

	it('shows/hides, animates with the storm and removes itself', () => {
		const { scene, citadel, mesh, material } = setup();
		citadel.setActive(false);
		expect(setThinInstanceCount).toHaveBeenLastCalledWith(mesh, 0);
		citadel.update(1, { ...createStormState(), flash: 0.5 });
		expect(setShaderFloat).toHaveBeenCalledWith(material, 'flash', 0.5);
		citadel.dispose();
		expect(removeFromScene).toHaveBeenCalledWith(scene, mesh);
	});
});
