import { describe, expect, it } from 'vitest';
import { huntLevel } from './hunt-level';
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

describe('huntLevel', () => {
    it('is nothing with no watcher, or a ghost', () => {
        expect(huntLevel(undefined)).toBe(0);
        expect(huntLevel(snap({ phase: 'locked', ghost: true }))).toBe(0);
    });

    it('rises with the phase, to full when locked or traced', () => {
        const level = (phase: WatcherSnapshot['phase']) => huntLevel(snap({ phase }));

        expect(level('dormant')).toBeLessThan(level('stirring'));
        expect(level('stirring')).toBeLessThan(level('searching'));
        expect(level('locked')).toBe(1);
        expect(huntLevel(snap({ traced: true }))).toBe(1);
    });
});
