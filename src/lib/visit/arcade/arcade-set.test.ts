import { describe, expect, it, vi } from 'vitest';
import { roomRoof } from './arcade-set';
import { ROOM } from './room';

vi.mock('@babylonjs/lite', () => import('$lib/test/lite-mock'));

describe('the arcade’s roof', () => {
	it('keeps the rain off past its walls and well over its ceiling', () => {
		const frame = {
			at: (p: [number, number, number]) => p,
			x: [1, 0, 0] as [number, number, number],
			z: [0, 0, 1] as [number, number, number]
		};
		const roof = roomRoof(frame);
		expect(roof.across).toBeGreaterThan(ROOM.right);
		expect(roof.along * 2).toBeGreaterThan(ROOM.back - ROOM.front);
		expect(roof.top).toBeGreaterThan(ROOM.ceiling + 10);
	});
});
