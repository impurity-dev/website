import { describe, expect, it } from 'vitest';
import { FaceActor } from './gaze';

describe('a face’s life', () => {
    const run = (seed: number, talking: boolean) => {
        const life = new FaceActor({ seed });
        return Array.from({ length: 200 }, () => life.step(0.05, 1, talking));
    };

    it('is the same for the same seed and different for another', () => {
        expect(run(3, true)).toEqual(run(3, true));
        expect(run(3, true)).not.toEqual(run(4, true));
    });

    it('blinks, glances and keeps its eyes in range', () => {
        const frames = run(1, false);
        expect(frames.some((f) => f.blink < 1)).toBe(true);
        expect(frames.some((f) => Math.abs(f.x) > 0.1)).toBe(true);
        for (const f of frames) expect(Math.abs(f.x)).toBeLessThanOrEqual(1);
    });

    it('moves the mouth only while talking', () => {
        expect(Math.max(...run(1, true).map((f) => f.mouth))).toBeGreaterThan(0.3);
        expect(Math.max(...run(1, false).map((f) => f.mouth))).toBe(0);
    });
});
