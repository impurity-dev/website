import { describe, expect, it } from 'vitest';
import { BODY, clipsOf } from '#lib/_test/clearance';
import { arcadeBlocks } from '#lib/visit/arcade/room/interior';
import { EYES } from '#lib/visit/arcade/room/room';
import { ARCADE_LAYOUT } from '#lib/visit/arcade/room/walkways';

describe('the room to walk FOUR NINES', () => {
    it('has nothing in the way of the head or body between any two spots', () => {
        expect(clipsOf(ARCADE_LAYOUT, arcadeBlocks(), { ...BODY, eyes: EYES })).toEqual([]);
    });
});
