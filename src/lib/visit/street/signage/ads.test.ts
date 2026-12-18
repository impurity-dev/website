import { describe, expect, it } from 'vitest';
import { BILLBOARDS, SCREENS_TURN, streetHolograms, streetScreens } from './ads';

describe('the street ads', () => {
    it('has billboards, holograms and screens', () => {
        expect(BILLBOARDS.length).toBeGreaterThan(0);
        expect(streetHolograms().length).toBeGreaterThan(0);
        expect(streetScreens().length).toBeGreaterThan(0);
    });

    it('turns its screens over in a short while', () => {
        expect(SCREENS_TURN.over).toBeGreaterThan(0);
        expect(SCREENS_TURN.over).toBeLessThan(1);
    });
});
