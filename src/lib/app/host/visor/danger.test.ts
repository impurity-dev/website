import { describe, expect, it } from 'vitest';
import { DANGER, dangerOf, lostOf } from './danger';

describe('signal you can feel', () => {
    it('shows no red while signal is high', () => {
        expect(dangerOf(100).edge).toBe(0);
        expect(dangerOf(DANGER.from).edge).toBe(0);
    });

    it('reddens and quickens the edges as signal falls toward the floor', () => {
        const [some, more, most] = [80, 60, DANGER.floor].map(dangerOf);
        expect(some.edge).toBeGreaterThan(0);
        expect(more.edge).toBeGreaterThan(some.edge);
        expect(most.edge).toBeCloseTo(DANGER.full);
        expect(more.beat).toBeLessThan(some.beat);
        expect(most.beat).toBeCloseTo(DANGER.fast);
        // never past the floor
        expect(lostOf(0)).toBe(1);
    });
});
