import { describe, expect, it } from 'vitest';
import { BLEND_RATE, limitedTurn, MAX_TURN, Ramp, Spring, TURN_ACCEL } from './chase';

describe("the chase's camera", () => {
    it('a spring comes to its target without overshooting or jumping', () => {
        const spring = new Spring({ settle: 0.3 });
        let last = 0;
        let most = 0;
        for (let t = 0; t < 2; t += 1 / 60) {
            const now = spring.step(1, 1 / 60);
            expect(now).toBeLessThanOrEqual(1 + 1e-9);
            most = Math.max(most, Math.abs(now - last));
            last = now;
        }
        expect(last).toBeCloseTo(1, 2);
        expect(most).toBeLessThan(0.1);
    });

    it('a spring keeps its speed through a change of target', () => {
        const spring = new Spring({ settle: 0.3 });
        for (let i = 0; i < 10; i++) spring.step(1, 1 / 60);
        const before = spring.value;
        const after = spring.step(-1, 1 / 60);
        expect(Math.abs(after - before)).toBeLessThan(0.1);
    });

    it('a ramp never changes a weight faster than its rate', () => {
        const ramp = new Ramp();
        const a = ramp.step(1, 1 / 60);
        expect(a).toBeCloseTo(BLEND_RATE / 60);
        let seconds = 0;
        while (ramp.value < 1) {
            ramp.step(1, 1 / 60);
            seconds += 1 / 60;
        }
        expect(seconds).toBeGreaterThanOrEqual(0.39);
    });

    it('the turn rate is capped and changes only so fast', () => {
        expect(limitedTurn(0, 100, 1 / 60)).toBeCloseTo(TURN_ACCEL / 60);
        expect(limitedTurn(MAX_TURN, 100, 1)).toBe(MAX_TURN);
        expect(limitedTurn(-MAX_TURN, -100, 1)).toBe(-MAX_TURN);
        expect(limitedTurn(2, -2, 1 / 60)).toBeGreaterThan(1.5);
    });
});
