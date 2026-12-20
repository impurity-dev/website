import { describe, expect, it } from 'vitest';
import { alertsFrom, SLO, type Sample } from './alerts';

const sample = (over: Partial<Sample> = {}): Sample => ({
    at: 0,
    served: 100,
    failed: 0,
    shed: 0,
    limited: 0,
    breakers: 0,
    deadLetters: 0,
    p99: 120,
    errorRate: 0,
    lag: 0,
    mirrorLag: 0,
    stale: 0,
    ...over
});

const ids = (history: Sample[]) => alertsFrom(history).map((a) => a.id);

describe('the alerts', () => {
    it('say nothing of a healthy city, or before there is anything to compare', () => {
        expect(ids([sample(), sample()])).toEqual([]);
        expect(ids([sample()])).toEqual([]);
        expect(ids([])).toEqual([]);
    });

    it('fire for each thing that would wake someone', () => {
        const base = sample();
        expect(ids([base, sample({ errorRate: SLO.errors + 0.01 })])).toEqual(['errors']);
        expect(ids([base, sample({ p99: SLO.p99 + 1 })])).toEqual(['slow']);
        expect(ids([base, sample({ shed: 1 })])).toEqual(['shedding']);
        expect(ids([base, sample({ breakers: 1 })])).toEqual(['breaker']);
        expect(ids([base, sample({ deadLetters: 1 })])).toEqual(['dead-letters']);
        expect(ids([base, sample({ stale: 1 })])).toEqual(['stale']);
    });

    it('does not fire for a lag that comes and goes, only for one that stays', () => {
        const behind = (n: number) => Array.from({ length: n }, () => sample({ lag: SLO.backlog + 1 }));
        expect(ids(behind(SLO.backlogSamples - 1))).toEqual([]);
        expect(ids(behind(SLO.backlogSamples))).toEqual(['backlog']);
        const mirror = Array.from({ length: SLO.backlogSamples }, () => sample({ mirrorLag: SLO.backlog + 1 }));
        expect(ids(mirror)).toEqual(['mirror-behind']);
        const recovering = [...behind(SLO.backlogSamples - 1), sample({ lag: 0 })];
        expect(ids(recovering)).toEqual([]);
    });
});
