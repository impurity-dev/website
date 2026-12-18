import { describe, expect, it } from 'vitest';
import { SPOTS, SPOT_LOOKS, STANDS, THINGS, findThing, thingsAt } from './room';

describe('the arcade room', () => {
    it('stands you somewhere and describes every spot', () => {
        for (const spot of SPOTS) {
            expect(STANDS[spot].feet).toHaveLength(3);
            expect(SPOT_LOOKS[spot].length).toBeGreaterThan(0);
        }
    });

    it('names each thing once, and finds it by its name', () => {
        const ids = THINGS.map((t) => t.id);
        expect(new Set(ids).size).toBe(ids.length);
        expect(findThing(ids[0])?.id).toBe(ids[0]);
        expect(findThing('nothing like it')).toBeUndefined();
    });

    it('lists only what is in plain sight at a spot', () => {
        for (const spot of SPOTS) for (const t of thingsAt(spot)) expect(t.hidden).toBeFalsy();
    });
});
