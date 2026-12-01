import { describe, expect, it, vi } from 'vitest';
import { setThinInstanceCount } from '@babylonjs/lite';
import { createFakeScene } from '$lib/test/lite-mock';
import { seededRandom } from '$lib/test/random';
import { DESTINATIONS, HUB_ID } from '$lib/content/locations';
import { ShaderManager } from '$lib/engine/shaders/manager';
import { CITADEL, citadelSdf, towerSdf } from './citadel';
import { along, clusterLinks } from './links';
import { carries, routeCode } from './traffic';
import { Motion } from '$lib/engine/voxels/voxel-field';
import {
	cableVoxels,
	gateVoxels,
	gazeToward,
	HUB_VIEW,
	HubRealm,
	hubRig,
	pickGate,
	portalPlacements
} from './hub';
import { archApex, insideArch } from './portal';
import { cross3 } from '$lib/engine/scene/framing';
import type { Vec3Tuple } from '$lib/engine/shared/math';
import { norm3, sub3 } from '$lib/engine/voxels/shapes';

vi.mock('@babylonjs/lite', () => import('$lib/test/lite-mock'));

describe('portalPlacements', () => {
	const placements = portalPlacements();

	it('puts a gate on each district, in order from the left', () => {
		expect(placements.map((p) => p.location.id)).toEqual(DESTINATIONS.map((d) => d.id));
		placements.forEach(({ sill }, i) => {
			expect(sill[2]).toBe(CITADEL.districts[i].z);
			// on the side facing the viewer
			expect(sill[0]).toBeLessThan(CITADEL.districts[i].x);
		});
	});

	it('sets each vortex in a real hole', () => {
		for (const { eye } of placements) expect(citadelSdf(...eye)).toBeGreaterThan(0);
	});

	it('turns every portal to face the establishing shot', () => {
		for (const { sill, normal } of placements) {
			const toViewer = [HUB_VIEW.position[0] - sill[0], HUB_VIEW.position[2] - sill[2]];
			expect(normal[0] * toViewer[0] + normal[2] * toViewer[1]).toBeGreaterThan(0);
			expect(Math.hypot(normal[0], normal[2])).toBeCloseTo(1);
		}
	});

	it('names every gate in its destination colour', () => {
		placements.forEach((placement, i) => {
			const lettering = gateVoxels(placement, i, seededRandom(1)).filter(
				(v) => v.rigid && v.c === placement.location.accent
			);
			expect(lettering.length).toBeGreaterThan(50);
		});
	});
});

// building the hub voxelises the whole cathedral, which is slow with every suite running
describe('HubRealm', { timeout: 20_000 }, () => {
	const realm = () =>
		new HubRealm({
			scene: createFakeScene(),
			shaders: new ShaderManager(),
			random: seededRandom(2)
		});

	it('lists its gates for screens too narrow to show them, and widens its lens there', () => {
		const hub = realm();
		expect(hub.markers().map((m) => m.path)).toEqual(DESTINATIONS.map((d) => `/${d.id}`));
		expect(hub.markers().every((m) => m.listOnly)).toBe(true);
		hub.fit(0.46);
		expect(hub.fov).toBeGreaterThan(1);
		hub.fit(1.7);
		expect(hub.fov).toBeUndefined();
	});

	it('rests near the establishing shot', () => {
		const { position } = hubRig(12);
		expect(
			Math.hypot(position[0] - HUB_VIEW.position[0], position[2] - HUB_VIEW.position[2])
		).toBeLessThan(10);
	});

	it("exits by diving through the destination's portal", () => {
		const hub = realm();
		const skills = hub.placements.find((p) => p.location.id === 'skills')!;
		const out = hub.exit('skills', hubRig(0));
		// Past the portal plane, on the far side from the viewer.
		const d = [out.position[0] - skills.eye[0], out.position[2] - skills.eye[2]];
		expect(d[0] * skills.normal[0] + d[1] * skills.normal[2]).toBeLessThan(0);
	});

	it('returns by bursting back out of the portal you left through', () => {
		const hub = realm();
		const about = hub.placements.find((p) => p.location.id === 'about')!;
		const entry = hub.entry('about');
		expect(
			Math.hypot(entry.position[0] - about.eye[0], entry.position[2] - about.eye[2])
		).toBeLessThan(8);
	});

	it('hides every part when inactive', () => {
		const hub = realm();
		vi.mocked(setThinInstanceCount).mockClear();
		hub.setActive(false);
		const counts = vi.mocked(setThinInstanceCount).mock.calls.map(([, n]) => n);
		expect(counts.length).toBeGreaterThanOrEqual(7 + 2 * DESTINATIONS.length);
		expect(counts.every((n) => n === 0)).toBe(true);
	});

	it('is the hub', () => {
		expect(realm().id).toBe(HUB_ID);
	});
});

describe('reaching for a door', () => {
	const placements = portalPlacements();
	const view = { pose: hubRig(0), fov: 0.8, aspect: 16 / 9 };
	/** Where a world point appears on screen. */
	const onScreen = (point: Vec3Tuple, aspect = view.aspect): [number, number] => {
		const forward = norm3(sub3(view.pose.target, view.pose.position));
		const right = norm3(cross3([0, 1, 0], forward));
		const up = cross3(forward, right);
		const to = sub3(point, view.pose.position);
		const dot = (a: Vec3Tuple) => a[0] * to[0] + a[1] * to[1] + a[2] * to[2];
		const half = Math.tan(view.fov / 2) * dot(forward);
		return [dot(right) / (half * aspect), dot(up) / half];
	};

	it('picks each door by its swirl, from a wide or a narrow screen', () => {
		for (const aspect of [16 / 9, 0.46]) {
			for (const { eye, location } of placements) {
				const at = onScreen(eye, aspect);
				expect(pickGate({ ...view, aspect }, at, placements)).toBe(location.id);
			}
		}
	});

	it('picks a door by its name', () => {
		for (const { sill, arch, location } of placements) {
			const name: Vec3Tuple = [sill[0] - 3, sill[1] + archApex(arch) + 2.7, sill[2]];
			expect(pickGate(view, onScreen(name), placements)).toBe(location.id);
		}
	});

	it('picks nothing in the sky, on the eye or in the sea', () => {
		const { eye } = CITADEL;
		for (const at of [[0, 0.95], onScreen([eye.x, eye.y, 0]), [0, -0.95]] as [number, number][]) {
			expect(pickGate(view, at, placements)).toBeUndefined();
		}
	});

	it('turns the eye down toward the door, to the side that door is on', () => {
		const [left, , middle, , right] = placements.map(gazeToward);
		expect(left[0]).toBeGreaterThan(0.1);
		expect(right[0]).toBeLessThan(-0.1);
		expect(middle[0]).toBeCloseTo(0);
		for (const [x, y] of [left, middle, right]) {
			expect(y).toBeLessThan(0);
			expect(Math.hypot(x, y)).toBeLessThan(0.3);
		}
	});
});

describe('gate surrounds', () => {
	const placements = portalPlacements();

	it('hangs living frames while the name holds still', () => {
		const voxels = gateVoxels(placements[0], 0, seededRandom(2));
		const living = voxels.filter((v) => !v.rigid);
		expect(living.length).toBeGreaterThan(60);
		expect(living.every((v) => v.m === Motion.Pulse)).toBe(true);
		expect(voxels.some((v) => v.rigid)).toBe(true);
	});

	it('lights windows up each district in its own colour', () => {
		placements.forEach((placement, i) => {
			const windows = gateVoxels(placement, i, seededRandom(3)).filter((v) => Array.isArray(v.s));
			expect(windows.length).toBeGreaterThan(25);
			expect(Math.max(...windows.map((v) => v.p[1]))).toBeGreaterThan(18);
		});
	});

	it('leaves each opening itself clear', () => {
		placements.forEach((placement, i) => {
			const { sill, arch } = placement;
			const inside = gateVoxels(placement, i, seededRandom(4)).filter(
				(v) =>
					!v.rigid &&
					v.p[1] > sill[1] + 0.5 &&
					insideArch(v.p[2] - sill[2], v.p[1] - sill[1], {
						...arch,
						halfWidth: arch.halfWidth - 0.4
					})
			);
			expect(inside).toEqual([]);
		});
	});
});

describe('the cluster wiring', () => {
	it('rings the districts and runs a spoke to each, without passing through the tower', () => {
		const links = clusterLinks();
		for (const kind of ['ring', 'spoke', 'bypass']) {
			expect(links.filter((l) => l.kind === kind)).toHaveLength(5);
		}
		for (const link of links) {
			for (let t = 0.1; t < 0.95; t += 0.05) expect(towerSdf(...along(link, t))).toBeGreaterThan(0);
		}
		expect(cableVoxels().length).toBeGreaterThan(300);
	});
});

describe('rerouting', () => {
	const links = clusterLinks();
	const open = (down: number) => links.filter((l) => carries(l, down));

	it('carries traffic on the ring and spokes, with every bypass dark, when all is well', () => {
		expect(open(0).map((l) => l.kind)).not.toContain('bypass');
		expect(open(0)).toHaveLength(10);
	});

	it('goes round a dead district by its bypass, and nothing touches it', () => {
		for (let dead = 0; dead < 5; dead++) {
			const live = open(1 << dead);
			expect(live.every((l) => !l.ends.includes(dead))).toBe(true);
			expect(live.filter((l) => l.kind === 'bypass').map((l) => l.around)).toEqual([dead]);
		}
	});

	it('gives every link a code the shader can unpick', () => {
		for (const link of links) {
			const code = routeCode(link);
			expect(code & 31).toBe(link.ends.reduce((m, i) => m | (1 << i), 0));
			expect((code >> 6) & 7).toBe(link.around === undefined ? 0 : link.around + 1);
			expect((code >> 10) & 7).toBe(link.kind === 'spoke' ? link.ends[0] + 1 : 0);
		}
	});
});
