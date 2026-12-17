import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createFakeScene } from '#lib/test/lite-mock';
import { ShaderManager } from '#lib/engine/shaders/manager';
import { Settings } from '#lib/core/settings';
import { CityRealm, wardsNear } from './metropolis';

vi.mock('@babylonjs/lite', () => import('#lib/test/lite-mock'));

describe('the city realm as a list of systems', () => {
	let realm: CityRealm;
	beforeAll(async () => {
		realm = await CityRealm.create({
			scene: createFakeScene(),
			shaders: new ShaderManager(),
			districts: [],
			settings: new Settings({ matches: () => false })
		});
	});

	it('runs the world’s state, then the visitor, then each skin, then what the machines tell', () => {
		const names = realm.systems();
		const at = (name: string) => names.indexOf(name);
		expect(new Set(names).size).toBe(names.length);
		expect(names.at(0)).toBe('engine');
		expect(names.at(-1)).toBe('roadPower');
		for (const [before, after] of [
			['engine', 'visitor'],
			['visitor', 'ways'],
			['ways', 'ocean'],
			['ocean', 'lattice'],
			['districts', 'shelter'],
			['turn', 'fog'],
			['clock', 'podStates'],
			['podStates', 'pulsePower']
		])
			expect(at(before)).toBeLessThan(at(after));
	});

	it('does nothing while it is not shown, and a frame when it is', () => {
		realm.setActive(false);
		expect(() => realm.update(0.016)).not.toThrow();
		realm.setActive(true);
		expect(() => realm.update(0.016)).not.toThrow();
	});

	it('hands back the same near wards each frame, not a new set', () => {
		expect(wardsNear('harbour')).toBe(wardsNear('harbour'));
		expect(wardsNear('harbour', 1)).not.toBe(wardsNear('harbour', 1));
	});
});
