import { describe, expect, it } from 'vitest';
import { Screen, type ScreenProps } from './screen';

const props = (shows: ScreenProps['shows']): ScreenProps => ({ at: [1, 2, 3], facing: [0, 2], wide: 4, high: 3, shows, seed: 0.5 });
const written = (screen: Screen) => {
    const out = new Float32Array(16).fill(7);
    screen.writeMatrix(out, 0);
    return out;
};

describe('Screen', () => {
    it('lays itself out across its facing, normalised', () => {
        const out = written(new Screen(props('talker')));
        expect([out[0], out[1]]).toEqual([0, 0]);
        expect(out[2]).toBeCloseTo(0.05);
        expect(out[8]).toBe(-4);
        expect([out[12], out[13], out[14], out[15]]).toEqual([1, 2, 3, 1]);
    });

    it('draws as nothing while it is off, and zeroes what was there', () => {
        const screen = new Screen(props('talker'));
        screen.set({ on: 0, look: 0, anger: 0 });
        expect(written(screen).every((n) => n === 0)).toBe(true);
    });

    it('opens an eye only as it begins to look, and marks it past 1', () => {
        const shut = new Screen(props('eye'));
        shut.set({ on: 1, look: 0, anger: 0 });
        const open = new Screen(props('eye'));
        open.set({ on: 1, look: 1, anger: 0.2 });
        expect(written(shut).every((n) => n === 0)).toBe(true);
        const out = written(open);
        expect(out[3]).toBe(1.5);
        expect(out[9]).toBe(0);
        expect(out[11]).toBeCloseTo(0.2);
    });

    it('says it changed only when its state does', () => {
        const screen = new Screen(props('talker'));
        screen.settle();
        screen.set({ on: 1, look: 0, anger: 0 });
        expect(screen.changed).toBe(false);
        screen.set({ on: 1, look: 0.5, anger: 0 });
        expect(screen.changed).toBe(true);
    });
});
