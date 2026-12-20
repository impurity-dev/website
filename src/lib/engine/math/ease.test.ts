import { describe, expect, it } from 'vitest';
import { clamp01, smooth, smoothstep, wrap } from './ease';

describe('ease', () => {
    it('clamp01 holds to 0..1', () => {
        expect([clamp01(-1), clamp01(0.5), clamp01(2)]).toEqual([0, 0.5, 1]);
    });
    it('smooth is 0, 0.5, 1 at 0, 0.5, 1 and holds outside', () => {
        expect([smooth(0), smooth(0.5), smooth(1), smooth(-3), smooth(3)]).toEqual([0, 0.5, 1, 0, 1]);
    });
    it('smoothstep runs from a to b', () => {
        expect([smoothstep(2, 4, 2), smoothstep(2, 4, 3), smoothstep(2, 4, 4)]).toEqual([0, 0.5, 1]);
        expect(smoothstep(2, 4, 9)).toBe(1);
    });
    it('wrap keeps n inside 0..size', () => {
        expect([wrap(0, 4), wrap(5, 4), wrap(-1, 4), wrap(4, 4)]).toEqual([0, 1, 3, 0]);
    });
});
