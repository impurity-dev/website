import { LENS } from '$lib/engine/cameras/head';
import { describe, expect, it, vi } from 'vitest';
import { seededRandom } from '$lib/test/random';
import { createFakeScene } from '$lib/test/lite-mock';
import { updateStorageBuffer } from '@babylonjs/lite';
import { armVoxels, figureVoxels } from '$lib/engine/voxels/figure';
import { ShaderManager } from '$lib/engine/shaders/manager';
import { worldToScreen } from '$lib/engine/scene/framing';
import {
	CREW,
	generateSafehouseVoxels,
	ROOM,
	SAFEHOUSE_SCALE,
	SafehouseRealm,
	safehouseRig
} from './safehouse';

vi.mock('@babylonjs/lite', () => import('$lib/test/lite-mock'));

describe('the safehouse', () => {
	const voxels = generateSafehouseVoxels(seededRandom(1));

	it('is an enclosed room: floor, walls and ceiling ribs', () => {
		expect(voxels.some((v) => v.p[1] < 0.2)).toBe(true);
		for (const x of [-ROOM.halfX, ROOM.halfX]) {
			expect(voxels.some((v) => v.p[0] === x && v.p[1] > 10)).toBe(true);
		}
		expect(voxels.some((v) => v.p[1] >= ROOM.ceiling)).toBe(true);
		expect(voxels.length).toBeLessThan(12_000);
	});

	it('has the two of them standing in view, eyes lit', () => {
		for (const { at, glow } of CREW) {
			const voxels = figureVoxels(at, glow);
			const visor = voxels.filter((v) => (v.e ?? 0) >= 1.5);
			expect(visor).toHaveLength(5);
			// a person's proportions: tall, and widest at the shoulders and arms
			const heights = voxels.map((v) => v.p[1] - at[1]);
			const widths = voxels.map((v) => Math.abs(v.p[0] - at[0]));
			expect(Math.max(...heights)).toBeGreaterThan(Math.max(...widths) * 3.5);
		}
	});

	it('gives a speaker a raised hand', () => {
		const [{ at, glow }] = CREW;
		const top = (raised: boolean) => Math.max(...armVoxels(at, glow, raised).map((v) => v.p[1]));
		expect(top(true)).toBeGreaterThan(top(false));
	});

	it('names them, marks who is talking, and widens its view on a narrow screen', () => {
		const realm = new SafehouseRealm({
			scene: createFakeScene(),
			shaders: new ShaderManager(),
			random: seededRandom(2)
		});
		realm.setActive(true);
		realm.speak('orin');
		expect(realm.markers().map((m) => [m.label, m.state])).toEqual([
			['VESPER', 'idle'],
			['ORIN', 'focused']
		]);
		realm.fit(0.46);
		// both of them, arms and all, fit across an upright phone
		const pose = safehouseRig(0);
		for (const { at } of CREW) {
			for (const x of [at[0] - 2.4, at[0] + 2.4]) {
				const view = { pose, fov: realm.fov!, aspect: 0.46 };
				expect(Math.abs(worldToScreen(view, [x, at[1] + 5, at[2]]).at[0])).toBeLessThan(1);
			}
		}
		realm.fit(1.7);
		expect(realm.fov).toBe(LENS.wide);
	});

	it('can come undone, so the crew’s portal is walked through as a door is', () => {
		const realm = new SafehouseRealm({
			scene: createFakeScene(),
			shaders: new ShaderManager(),
			random: seededRandom(2)
		});
		expect(realm.chaos).toBeTypeOf('function');
		realm.chaos?.(0.5, [0, 0, 0]);
	});

	it('is stood in, not circled: the head comes round to whoever is talking, and back', () => {
		const realm = new SafehouseRealm({
			scene: createFakeScene(),
			shaders: new ShaderManager(),
			random: seededRandom(2)
		});
		expect(realm.firstPerson).toBe(true);
		const settle = () => {
			for (let t = 0; t < 6; t += 0.05) realm.update(0.05);
			return realm.rig(0);
		};
		const ahead = settle();
		realm.speak(CREW[0].name);
		const turned = settle();
		expect(turned.position).toEqual(ahead.position);
		const side = Math.sign(CREW[0].at[0]);
		expect(Math.sign(turned.target[0] - ahead.target[0])).toBe(side);
		expect(realm.locate(CREW[0].name)).toBeDefined();
		realm.speak(undefined);
		expect(settle().target[0]).toBeCloseTo(ahead.target[0], 0);
	});

	it('puts the names where the crew channel cannot cover them', () => {
		const realm = new SafehouseRealm({
			scene: createFakeScene(),
			shaders: new ShaderManager(),
			random: seededRandom(2)
		});
		const view = { pose: realm.rig(0), fov: 0.8, aspect: 16 / 9 };
		// the view and the names are in the world's units, made larger together
		expect(view.pose.position[2]).toBeCloseTo(safehouseRig(0).position[2] * SAFEHOUSE_SCALE);
		for (const { at } of realm.markers()) {
			const [, y] = worldToScreen(view, at).at;
			expect(y).toBeLessThan(0.3);
			expect(y).toBeGreaterThan(-0.75);
		}
	});

	it('keeps the camera inside, with a clear view of both', () => {
		for (let t = 0; t < 60; t += 3) {
			const { position } = safehouseRig(t);
			expect(Math.abs(position[0])).toBeLessThan(ROOM.halfX);
			expect(position[2]).toBeGreaterThan(ROOM.front);
		}
	});
});

describe('the arms of the two', () => {
	it('raises the speaker’s and puts the resting one away, and back', () => {
		const realm = new SafehouseRealm({
			scene: createFakeScene(),
			shaders: new ShaderManager(),
			random: seededRandom(2)
		});
		/** Whether VESPER's resting arms, and the raised one, are there. */
		const arms = () => {
			realm.update(0.1);
			const table = vi.mocked(updateStorageBuffer).mock.calls.at(-1)![2] as unknown as Float32Array;
			return [table[2 * 4 + 1], table[3 * 4 + 1]];
		};
		expect(arms()).toEqual([1, 0]);
		realm.speak('vesper');
		expect(arms()).toEqual([0, 1]);
		realm.speak(undefined);
		expect(arms()).toEqual([1, 0]);
	});
});
