import { describe, expect, it } from 'vitest';
import { hudStatus, panelTone } from './status';
import type { WatcherSnapshot } from '#lib/kit/watcher/watcher';

const snapshot = (patch: Partial<WatcherSnapshot> = {}): WatcherSnapshot => ({
    phase: 'dormant',
    kind: undefined,
    appearance: 0,
    integrity: 100,
    encounter: undefined,
    traced: false,
    ghost: false,
    ...patch
});
const encounter = {
    source: 'trip' as const,
    also: [],
    phrase: 'go dark',
    limit: 5,
    remaining: 5,
    lead: 0
};

describe('hudStatus', () => {
    it.each([
        [{}, 'secure'],
        [{ phase: 'withdrawing' }, 'secure'],
        [{ phase: 'stirring' }, 'noticed'],
        [{ phase: 'searching' }, 'scanning'],
        [{ phase: 'locked' }, 'exposed'],
        [{ phase: 'locked', encounter }, 'exposed'],
        [{ phase: 'locked', traced: true }, 'traced'],
        [{ phase: 'searching', ghost: true }, 'ghost']
    ] as const)('reads %j as %s', (patch, state) => {
        expect(hudStatus(snapshot(patch)).state).toBe(state);
    });

    it('warns when one more failure would trace you', () => {
        expect(hudStatus(snapshot({ integrity: 34 }))).toMatchObject({
            critical: true,
            label: 'WEAK SIGNAL',
            risk: '1 MISS LEFT'
        });
        // what is happening now still comes first
        expect(hudStatus(snapshot({ integrity: 34, phase: 'searching' })).label).toBe('BEING WATCHED');
        expect(hudStatus(snapshot({ integrity: 66 })).critical).toBe(false);
        expect(hudStatus(snapshot({ integrity: 20, ghost: true })).critical).toBe(false);
    });
});

describe('panelTone', () => {
    it('is green while hidden, and warms through amber and orange to red as it closes in', () => {
        const tone = (patch: Partial<WatcherSnapshot>) => panelTone(hudStatus(snapshot(patch)));
        const tones = [tone({}), tone({ phase: 'stirring' }), tone({ phase: 'searching' }), tone({ phase: 'locked' })];

        // (green at rest, the heartbeat with it)
        expect(tones[0]).toBe('#4cf28a');
        expect(new Set(tones).size).toBe(4);
        expect(tone({ phase: 'locked', traced: true })).toBe(tones[3]);
    });

    it('goes red when unseen but one failure from the end, and violet in ghost mode', () => {
        expect(panelTone(hudStatus(snapshot({ integrity: 34 })))).toBe(panelTone(hudStatus(snapshot({ phase: 'locked' }))));
        expect(panelTone(hudStatus(snapshot({ ghost: true })))).toBe('#a79fd0');
    });
});
