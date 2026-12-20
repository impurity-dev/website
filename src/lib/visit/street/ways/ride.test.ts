import { describe, expect, it } from 'vitest';
import { AHEAD } from '#lib/visit/street/rail/rail-approach';
import { LINE, STOP } from '#lib/visit/street/street';
import { CARRIAGE, rideAt } from '#lib/visit/street/ways/train';
import { BRIDGE_AT, RIDE_AIR, RIDE_STAGE, rideAir, rideStaging, sinceBridge } from './ride';

describe('riding in', () => {
    it('builds the city only once the ride has begun it', () => {
        expect(rideStaging(0).elapsed).toBe(0);
        expect(rideStaging(RIDE_STAGE.from + 3).elapsed).toBeCloseTo(3);
        expect(rideStaging(1).focus).toBe(RIDE_STAGE.focus);
    });

    it('raises the bridge once the train is near it, by the train’s clock', () => {
        expect(sinceBridge(rideAt(0))).toBeLessThan(0);
        expect(sinceBridge(rideAt(1000))).toBeGreaterThan(0);
        expect(rideStaging(1000).beside).toBe(sinceBridge(rideAt(1000)));
        expect(BRIDGE_AT + AHEAD.lead).toBeGreaterThan(0);
    });

    it('thins the air only while riding in the open, and not once in the tunnel', () => {
        const open = LINE.tunnel + STOP - CARRIAGE[0] + 1;
        const tunnel = LINE.tunnel + STOP - CARRIAGE[0] - 1;

        expect(rideAir('riding', open)).toBe(RIDE_AIR);
        expect(rideAir('riding', tunnel)).toBeUndefined();
        expect(rideAir('platform', open)).toBeUndefined();
        expect(rideAir('riding', undefined)).toBeUndefined();
    });
});
