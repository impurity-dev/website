import { describe, expect, it } from 'vitest';
import { defineWave, type WaveSpec } from './wave-spec';

describe('defineWave', () => {
    it('hands the wave back as it was written, its own state forgotten', () => {
        const spec: WaveSpec<{ n: number }> = {
            id: 'w',
            title: 'W',
            alarm: 'a',
            init: () => ({ n: 1 }),
            tick: (s, dt) => void (s.n += dt),
            harm: () => 0,
            actions: [],
            solved: (s) => s.n > 1,
            gauges: () => [],
            nodes: () => [],
            hint: () => 'try',
            lesson: 'l',
            relates: 'objective' as never
        };
        const wave = defineWave(spec);
        const state = wave.init();
        wave.tick(state, 2);

        expect(wave.id).toBe('w');
        expect(wave.solved(state)).toBe(true);
    });
});
