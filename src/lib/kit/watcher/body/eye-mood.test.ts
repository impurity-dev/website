import { describe, expect, it } from 'vitest';
import { AT_REST, easeMood, eyeMood } from './eye-mood';
import type { WatcherSnapshot } from '#lib/kit/watcher/watcher';

const snap = (extra: Partial<WatcherSnapshot>): WatcherSnapshot => ({
    phase: 'dormant',
    kind: undefined,
    appearance: 0,
    integrity: 100,
    encounter: undefined,
    traced: false,
    ghost: false,
    ...extra
});

describe('eyeMood', () => {
    it('is at rest with nothing, or while dormant', () => {
        expect(eyeMood(undefined)).toEqual(AT_REST);
        expect(eyeMood(snap({}))).toEqual(AT_REST);
    });

    it('searches with its beam out and looks nowhere in particular', () => {
        const mood = eyeMood(snap({ phase: 'searching' }));

        expect(mood.beam).toBe(1);
        expect(mood.stare).toBe(0);
    });

    it('widens and fixes on you as the time runs out', () => {
        const at = (remaining: number) => eyeMood(snap({ phase: 'locked', encounter: { remaining, limit: 10 } as never }));

        expect(at(1).lid).toBeGreaterThan(at(9).lid);
        expect(at(1).stare).toBeGreaterThan(at(9).stare);
    });

    it('wholly stares once traced', () => {
        expect(eyeMood(snap({ traced: true }))).toEqual({ assemble: 1, lid: 1, stare: 1, beam: 1 });
    });
});

describe('easeMood', () => {
    it('stays put in no time, and closes the gap over time without overshooting', () => {
        const to = { assemble: 1, lid: 1, stare: 1, beam: 1 };

        expect(easeMood(AT_REST, to, 0)).toEqual(AT_REST);
        const some = easeMood(AT_REST, to, 0.2);
        expect(some.lid).toBeGreaterThan(0);
        expect(some.lid).toBeLessThan(1);
        expect(easeMood(AT_REST, to, 100).stare).toBeCloseTo(1);
    });
});
