import { describe, expect, it } from 'vitest';
import shader from '$lib/engine/shaders/wgsl/town.vertex.wgsl?raw';
import { ARCADE } from './layout';
import { doorsShut } from './marks';

describe('the doors in the town shader', () => {
	it('slide the arcade’s out of its frame, never thinning them where they stand', () => {
		const half = /const ARCADE_DOOR_HALF = ([\d.]+);/.exec(shader)?.[1];
		expect(Number(half)).toBe(ARCADE.door.half);
		expect(shader).toContain('tucked = step(abs(u + run), ARCADE_DOOR_HALF);');
		expect(shader).not.toMatch(/select\(1\.0, marks\.x, doors\)/);
	});

	it('draw nothing of the train’s once open', () => {
		expect(shader).toContain('tucked *= step(0.01, sliding);');
	});
});

describe('the arcade’s doors', () => {
	const at = ARCADE.s;

	it('open as you come up to them while it can be gone into', () => {
		for (const beat of ['ride', 'platform', 'roam', 'arcade']) {
			expect(doorsShut(beat, at - 40), beat).toBe(true);
			expect(doorsShut(beat, at - 12), beat).toBe(false);
			expect(doorsShut(beat, at + 20), beat).toBe(false);
		}
	});

	it('never shut on you, and stay shut once you have left', () => {
		expect(doorsShut('leave', at + 10)).toBe(false);
		expect(doorsShut('leave', at - 2)).toBe(false);
		expect(doorsShut('leave', at - 12)).toBe(true);
		expect(doorsShut('seen', at - 12)).toBe(true);
		expect(doorsShut(undefined, at - 12)).toBe(true);
	});
});
