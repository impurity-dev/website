import { describe, expect, it } from 'vitest';
import { ignite, IGNITE } from './ignite';

const times = Array.from({ length: 150 }, (_, i) => ((i + 1) / 150) * IGNITE.lasts);

describe('a sign of light coming on', () => {
    it('is dark until its moment, and simply on once it is over', () => {
        expect(ignite(-1).glow).toBe(0);
        expect(ignite(0).wide).toBe(0);
        expect(ignite(IGNITE.lasts)).toEqual({ wide: 1, high: 1, glow: 1 });
        expect(ignite(1e9)).toEqual({ wide: 1, high: 1, glow: 1 });
    });

    it('snaps out as a line, then opens, never shrinking', () => {
        const line = ignite(IGNITE.line * 0.8);
        expect(line.wide).toBeGreaterThan(0.5);
        expect(line.high).toBeLessThan(0.1);
        const sizes = times.map((t) => ignite(t));
        sizes.slice(1).forEach((now, i) => {
            expect(now.wide).toBeGreaterThanOrEqual(sizes[i].wide);
            expect(now.high).toBeGreaterThanOrEqual(sizes[i].high);
        });
    });

    it('flashes, then stutters twice before it holds', () => {
        expect(ignite(IGNITE.open * 0.9).glow).toBeGreaterThan(1.5);
        const open = times.filter((t) => t > IGNITE.open).map((t) => ignite(t).glow < 0.5);
        const stutters = open.filter((dim, i) => dim && !open[i - 1]).length;
        expect(stutters).toBe(2);
    });

    it('is simply on, where less motion is asked for', () => {
        expect(ignite(0.05, true)).toEqual({ wide: 1, high: 1, glow: 1 });
        expect(ignite(-1, true).glow).toBe(0);
    });
});
