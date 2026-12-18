import { describe, expect, it } from 'vitest';
import { RIDE_SECONDS, STOP, TRAIN_LENGTH, departAt, inDoor, rideAt, rockAt, trainAt, DOORS, YOUR_DOOR } from './train';

describe('the train', () => {
    it('rides in and stops at the platform', () => {
        expect(rideAt(0)).toBeGreaterThan(rideAt(RIDE_SECONDS / 2));
        expect(rideAt(RIDE_SECONDS)).toBeCloseTo(rideAt(RIDE_SECONDS + 5), 5);
    });

    it('pulls out and is gone into the tunnel', () => {
        expect(departAt(0)).toBe(STOP);
        expect(departAt(1_000)).toBeUndefined();
    });

    it('is the same for the same moment, and is absent between trains', () => {
        expect(trainAt(500)).toBe(trainAt(500));
        const seen = Array.from({ length: 400 }, (_, i) => trainAt(i * 5));
        expect(seen.some((at) => at === undefined)).toBe(true);
        expect(seen.some((at) => at !== undefined)).toBe(true);
    });

    it('stands still once stopped', () => {
        const { side, up } = rockAt(RIDE_SECONDS + 30);
        expect(Math.abs(side)).toBeLessThan(0.01);
        expect(Math.abs(up)).toBeLessThan(0.01);
    });

    it('has a door at every car, yours among them', () => {
        expect(DOORS).toContain(YOUR_DOOR);
        expect(inDoor(YOUR_DOOR)).toBe(true);
        expect(TRAIN_LENGTH).toBeGreaterThan(0);
    });
});
