import { describe, expect, it } from 'vitest';
import { FpsMeter, toneOf, WINDOW_MS } from './fps';

const run = (meter: FpsMeter, from: number, step: number, until: number) => {
    const out: number[] = [];
    for (let t = from; t <= until; t += step) {
        const fps = meter.frame(t);
        if (fps !== undefined) out.push(fps);
    }
    return out;
};

describe('the frame counter', () => {
    it('says nothing until a window has gone by, and then the frames a second in it', () => {
        const meter = new FpsMeter();
        expect(meter.frame(0)).toBeUndefined();
        expect(meter.frame(1000 / 60)).toBeUndefined();
        const [fps] = run(meter, 2000 / 60, 1000 / 60, 2000);
        expect(fps).toBeGreaterThan(58);
        expect(fps).toBeLessThan(62);
    });

    it('follows a slowdown, and starts again after a pause', () => {
        const meter = new FpsMeter();
        const smooth = run(meter, 0, 1000 / 60, 3000).at(-1)!;
        const slow = run(meter, 3000, 1000 / 20, 6000).at(-1)!;
        expect(smooth).toBeGreaterThan(55);
        expect(slow).toBeCloseTo(20, 0);
        meter.reset();
        // the first frame after a pause only starts the count: the gap is not a slow frame
        expect(meter.frame(60_000)).toBeUndefined();
        expect(run(meter, 60_016, 1000 / 60, 62_000)[0]).toBeGreaterThan(55);
        expect(WINDOW_MS).toBeGreaterThan(100);
    });

    it('calls 60 good, 40 uneasy and 20 bad', () => {
        expect([60, 50, 40, 30, 20].map(toneOf)).toEqual(['good', 'good', 'warn', 'warn', 'bad']);
    });
});
