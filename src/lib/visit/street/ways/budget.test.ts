import { describe, expect, it } from 'vitest';
import { BUDGET } from './budget';
import { hurlsOf, ROAD_WAYS } from './hurl';
import { CHASE_WAYS } from './street-chase';
import { PACK } from '#lib/visit/street/plunge/pack';

describe('what may be on the street at once', () => {
    it('keeps the pack to the budget: few of them, and one up close', () => {
        expect(PACK.many).toBe(BUDGET.pack.many);
        expect(PACK.few).toBe(BUDGET.pack.near);
        expect(PACK.many).toBeLessThanOrEqual(7);
        expect(PACK.few).toBeLessThan(PACK.many);
    });

    it('throws at most the budget on every way, one flier at a time, a second thing only on a long run', () => {
        for (const way of CHASE_WAYS) {
            const hurls = hurlsOf(way);
            expect(hurls.length > 0, way).toBe(ROAD_WAYS.includes(way));
            expect(hurls.length, way).toBeLessThanOrEqual(BUDGET.hurls.perRun);
            expect(hurls.filter((h) => h.kind === 'drone').length, way).toBeLessThanOrEqual(BUDGET.fliers.atOnce);
            // never at one moment: each is told after the one before has had its window
            hurls.slice(1).forEach((h, i) => expect(h.share, way).toBeGreaterThan(hurls[i].share));
        }
    });

    it('allows one mouth and one moment', () => {
        expect(BUDGET.mouths.atOnce).toBe(1);
        expect(BUDGET.moments.perLeg).toBe(1);
    });
});
