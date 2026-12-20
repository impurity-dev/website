import { describe, expect, it } from 'vitest';
import { sweepBeam } from './ambush-beam';
import type { Exposure } from '#lib/visit/city/metropolis/index';

const expo = (over: Partial<Exposure> = {}): Exposure => ({ at: [10, 4, 0], radius: 18, sight: 'turning', since: 0, line: [], ...over });
const eye: [number, number, number] = [0, 60, 0];

describe('sweepBeam', () => {
    it('shines no beam when nothing is watched, or when the way is clear', () => {
        expect(sweepBeam(expo({ at: undefined }), eye)).toBeUndefined();
        expect(sweepBeam(expo({ sight: 'clear' }), eye)).toBeUndefined();
    });

    it('comes from the eye, and falls under the stretch', () => {
        const beam = sweepBeam(expo(), eye)!;

        expect(beam.apex).toBe(eye);
        expect(beam.tip[1]).toBe(2);
    });

    it('turns in from the side as it readies, and is on the stretch when it has', () => {
        const start = sweepBeam(expo({ since: 0 }), eye)!;
        const late = sweepBeam(expo({ since: 100 }), eye)!;

        expect(Math.abs(start.tip[2])).toBeGreaterThan(Math.abs(late.tip[2]));
        expect(late.tip[2]).toBeCloseTo(0);
    });

    it('is brighter and wider when sweeping than when turning, and sweeps to and fro within the stretch', () => {
        const turning = sweepBeam(expo(), eye)!;
        const sweeping = sweepBeam(expo({ sight: 'sweeping', since: 0.3 }), eye)!;

        expect(sweeping.power).toBeGreaterThan(turning.power);
        expect(sweeping.radius).toBeGreaterThan(turning.radius);
        for (let t = 0; t < 5; t += 0.4) expect(Math.abs(sweepBeam(expo({ sight: 'sweeping', since: t }), eye)!.tip[2])).toBeLessThanOrEqual(18 * 0.7 + 1e-6);
    });
});
