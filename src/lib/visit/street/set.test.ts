import { describe, expect, it, vi } from 'vitest';

vi.mock('@babylonjs/lite', () => import('$lib/test/lite-mock'));

import { createFakeScene, setShaderFloat, setThinInstanceCount } from '$lib/test/lite-mock';
import { Turn } from '$lib/engine/effects/turn';
import { BUILD } from '$lib/engine/effects/build';
import type { ShaderManager } from '$lib/engine/shaders/manager';
import type { District } from '$lib/visit/city/realm/metropolis';
import { StreetSet } from './set';
import { SIGNS, TRAIN } from './street';

const shaders = { get: () => ({ vertex: '', fragment: '' }) } as unknown as ShaderManager;

describe('the street as it is drawn', () => {
	it('is a district the city can be handed: one skin, its ward, where its air is', async () => {
		const street: District = await StreetSet.create({ scene: createFakeScene() as never, shaders });
		expect(street.ward).toBe('harbour');
		expect(street.skins()).toHaveLength(1);
		street.setActive(false);
		expect(
			vi.mocked(setThinInstanceCount).mock.calls.filter(([, n]) => n === 0).length
		).toBeGreaterThanOrEqual(2);
	}, 60_000);

	it('runs its train by its own clock', async () => {
		const street = await StreetSet.create({ scene: createFakeScene() as never, shaders });
		const train = () =>
			vi
				.mocked(setShaderFloat)
				.mock.calls.filter(([, name]) => name === 'train')
				.at(-1)?.[2];
		street.update(1);
		expect(train()).toBe(1e6);
		street.update(TRAIN.first);
		expect(train()).toBeLessThan(1e5);
	}, 60_000);

	it('lights its signs as the build reaches them, red as far as the change has', async () => {
		const street = await StreetSet.create({ scene: createFakeScene() as never, shaders });
		const calm = new Turn([0, 0, 0]);
		calm.set('calm');
		const all = street.signs(calm, undefined);
		expect(all).toHaveLength(SIGNS.length);
		expect(all.every((s) => s.anger === 0)).toBe(true);
		const focus = SIGNS[0].at;
		expect(street.signs(calm, { elapsed: 0, focus })).toEqual([]);
		expect(street.signs(calm, { elapsed: 60, focus })).toHaveLength(SIGNS.length);
		expect(street.signs(calm, { elapsed: BUILD.pop, focus }).length).toBeLessThan(SIGNS.length);
		const angry = new Turn([0, 0, 0]);
		expect(street.signs(angry, undefined).every((s) => s.anger === 1)).toBe(true);
	}, 60_000);
});
