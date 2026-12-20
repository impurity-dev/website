import { describe, expect, it } from 'vitest';
import { LEGS } from '#lib/visit/street/ways/street-chase';
import { focusOf, SPECTACLES, spectacleAt, spectacleMovers } from './spectacle';
import { GATE, STREET_FEET, streetPoint } from '#lib/visit/street/layout';
import { SHUTTER } from '#lib/visit/street/town/alive';

/** The moments of the chase's legs (the cliff's are the shutter being smashed). */
const CHASE = SPECTACLES.filter((x) => x.leg !== 'cliff');

describe('the chase’s cinematic moments', () => {
    it('are sprinkled: at most one a leg, in legs of the chase, never more than a few seconds', () => {
        const legs = CHASE.map((x) => x.leg);
        expect(new Set(legs).size).toBe(legs.length);
        expect(legs.length).toBeGreaterThanOrEqual(3);
        expect(legs.length).toBeLessThanOrEqual(LEGS.length);
        for (const x of CHASE) {
            expect(LEGS.map((l) => l.id)).toContain(x.leg);
            expect(x.seconds).toBeLessThan(2.5);
            expect(x.what.length).toBeGreaterThan(10);
        }
    });

    it('plays each only in its window, and knows where the eyes go', () => {
        const [first] = SPECTACLES;
        expect(spectacleAt(first.leg, first.at - 0.1)).toBeUndefined();
        expect(spectacleAt(first.leg, first.at + 0.1)?.spectacle).toBe(first);
        expect(spectacleAt(first.leg, first.at + first.seconds + 0.1)).toBeUndefined();
        expect(spectacleAt('roam', first.at + 0.1)).toBeUndefined();
        // a flyer goes from one end to the other
        const fly = SPECTACLES.find((x) => x.kind === 'flyby')!;
        expect(focusOf(fly, 0)).not.toEqual(focusOf(fly, fly.seconds));
    });

    it('happens in view: within reach of the eyes from where the leg begins', () => {
        for (const x of CHASE) {
            const leg = LEGS.find((l) => l.id === x.leg)!;
            const [u, s, lift = 0] = leg.from;
            const eyes = streetPoint(s, u, STREET_FEET + lift);
            const near = Math.min(
                ...[0, 0.25, 0.5, 0.75, 1].map((k) => {
                    const at = focusOf(x, k * x.seconds);
                    return Math.hypot(at[0] - eyes[0], at[2] - eyes[2]);
                })
            );
            expect(near, x.what).toBeLessThan(60);
        }
    });

    it('flings a burst out and down, and flies a flyer across', () => {
        const movers = spectacleMovers();
        for (const [i, x] of SPECTACLES.entries()) {
            const own = movers.filter((m) => m.index === i);
            expect(own.length).toBe(x.kind === 'burst' ? 30 : 1);
            if (x.kind === 'burst') for (const { mover } of own) expect(mover.way.at(-1)![1]).toBeLessThan(mover.way[0][1]);
        }
    });

    it('smashes the shutter: something flies in and arrives as it holds, then it bursts', () => {
        const [fly, burst] = SPECTACLES.filter((x) => x.leg === 'cliff');
        expect(fly.kind).toBe('flyby');
        expect(burst.kind).toBe('burst');
        expect(fly.at + fly.seconds).toBeCloseTo(SHUTTER.hold);
        expect(burst.at).toBeCloseTo(SHUTTER.hold);
        // one at a time, never overlapping
        expect(spectacleAt('cliff', 0.5)?.spectacle).toBe(fly);
        expect(spectacleAt('cliff', SHUTTER.hold + 0.2)?.spectacle).toBe(burst);
        // it ends at the shutter
        const [x, , z] = focusOf(fly, fly.seconds);
        const shutter = streetPoint(GATE.s, 0, STREET_FEET);
        expect(Math.hypot(x - shutter[0], z - shutter[2])).toBeLessThan(2);
    });
});
