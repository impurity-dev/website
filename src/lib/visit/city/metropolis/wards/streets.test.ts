import { describe, expect, it } from 'vitest';
import { BUSIEST, pulseHeat, pulsePower, wayPower } from './streets';

describe('how a way shows its traffic', () => {
    it('is dark when it has lost an end or is cut, dim when idle, and full at its busiest', () => {
        expect(wayPower({ alive: false, cut: false, rate: 50 })).toBeLessThan(0.1);
        expect(wayPower({ alive: true, cut: true, rate: 50 })).toBeLessThan(0.1);
        const idle = wayPower({ alive: true, cut: false, rate: 0 });
        const half = wayPower({ alive: true, cut: false, rate: BUSIEST / 2 });
        const full = wayPower({ alive: true, cut: false, rate: BUSIEST * 3 });
        expect(idle).toBeGreaterThan(0.1);
        expect(idle).toBeLessThan(half);
        expect(half).toBeLessThan(full);
        expect(full).toBe(1);
    });

    it('runs the pulses hotter with traffic, with refusals, and with a backlog on a canal', () => {
        const calm = pulseHeat({ rate: 0, failures: 0, lag: 0 });
        expect(pulseHeat({ rate: BUSIEST, failures: 0, lag: 0 })).toBeGreaterThan(calm);
        expect(pulseHeat({ rate: 0, failures: 0, lag: 0, hot: 1 })).toBeGreaterThan(calm);
        expect(pulseHeat({ rate: 0, failures: 2, lag: 0 })).toBeGreaterThan(calm);
        expect(pulseHeat({ rate: 0, failures: 0, lag: 400 })).toBeGreaterThan(calm);
        expect(pulseHeat({ rate: 99, failures: 99, lag: 9999 })).toBe(1);
    });
});

describe('the pulses of a way', () => {
    const at = (m: Partial<Parameters<typeof pulsePower>[0]>) => pulsePower({ alive: true, heat: 0, signalled: false, time: 0, ...m });

    it('go out with the way, burn hotter with traffic, and throb where the signal runs', () => {
        expect(at({ alive: false, heat: 1 })).toBeLessThan(0.1);
        expect(at({ heat: 1 })).toBeGreaterThan(at({ heat: 0 }) + 1);
        const throb = [0, 0.26, 0.79].map((time) => at({ signalled: true, time }));
        expect(Math.max(...throb) - Math.min(...throb)).toBeGreaterThan(2);
        // a signal is heard even along a way that has lost an end
        expect(at({ alive: false, signalled: true })).toBeGreaterThan(1);
    });
});
