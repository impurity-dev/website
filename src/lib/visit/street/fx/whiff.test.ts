import { describe, expect, it } from 'vitest';
import { Whiff, WHIFF, whiffOptions, whiffThickness } from './whiff';

describe('the whiff of steam', () => {
    it('comes in quickly, goes slowly, and is nothing outside its life', () => {
        expect(whiffThickness(0)).toBe(0);
        expect(whiffThickness(1)).toBe(0);
        expect(whiffThickness(0.15)).toBeGreaterThan(whiffThickness(0.05));
        expect(whiffThickness(0.5)).toBeGreaterThan(whiffThickness(0.9));
    });

    it('is over after its life, and one fire is one whiff', () => {
        const whiff = new Whiff();
        expect(whiff.live).toBe(false);
        whiff.fire();
        whiff.update(WHIFF.life * 0.3);
        expect(whiff.live).toBe(true);
        expect(whiff.thickness).toBeGreaterThan(0);
        whiff.update(WHIFF.life);
        expect(whiff.live).toBe(false);
        expect(whiff.thickness).toBe(0);
    });

    it('is a still wisp when motion is not welcome', () => {
        const still = whiffOptions([0, 0, 0], true);
        expect(still.drift).toEqual([0, 0]);
        expect(still.rise).toBeLessThan(whiffOptions([0, 0, 0], false).rise);
    });
});
