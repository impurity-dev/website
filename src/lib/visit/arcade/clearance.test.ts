import { describe, expect, it } from 'vitest';
import { BODY, clipsOf } from '$lib/test/clearance';
import { arcadeBlocks } from './interior';
import { ARCADE_LAYOUT, EYES } from './room';

describe('the room to walk UPTIME', () => {
	it('has nothing in the way of the head or body between any two spots', () => {
		expect(clipsOf(ARCADE_LAYOUT, arcadeBlocks(), { ...BODY, eyes: EYES })).toEqual([]);
	});
});
