import { describe, expect, it, vi } from 'vitest';
import { BUILD, builtAt } from '#lib/engine/effects/build';
import { HEIGHTS, placeOf } from '#lib/visit/city/metropolis/nav/plan';
import { WARP_IN } from '#lib/engine/scene/transition';
import { RIDE_LOOKS } from '#lib/visit/street/buildings/stands';
import { BRIDGE_AT, RIDE_STAGE, sinceBridge } from '#lib/visit/street/street-set';
import { SPAN_BRIDGE, WATERFRONT_BUILD, WATERFRONT_FRAME } from '#lib/visit/city/metropolis/skyline/waterfront';
import { GIANTS } from '#lib/visit/city/metropolis/build/circuits';
import { builtAt as reachedAt } from '#lib/engine/effects/build';
import { AHEAD } from '#lib/visit/street/rail/rail-approach';
import { LINE } from '#lib/visit/street/layout';
import { CARRIAGE, RIDE, rideAt, STOP, TRAIN, TRAIN_DECK, TRAIN_LENGTH, trainBuiltAt } from '#lib/visit/street/ways/train';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));

describe('coming out of the warp onto the train', () => {
    // the ride begins as the voxel tunnel does; the world is built from its light
    const lit = WARP_IN.cut;

    it('keeps you looking down your car until the train is whole round you', () => {
        const whole = lit + BUILD.pop + Math.max(trainBuiltAt(-TRAIN_LENGTH / 2, TRAIN_DECK + TRAIN.high), trainBuiltAt(TRAIN_LENGTH / 2, TRAIN_DECK + TRAIN.high));
        // the last moment the eyes are still down the car (they may dip, to your hands, before it)
        const away = RIDE_LOOKS.findIndex((k) => k.round !== RIDE_LOOKS[0].round);
        const turns = RIDE_LOOKS[away - 1].at;
        // all but the last of it, the far roof
        expect(turns).toBeGreaterThan(whole - 1);
    });

    it('builds the city as you come to it: barely begun when you first look, whole by the tunnel', () => {
        const tunnel = (RIDE.from - STOP - LINE.tunnel) / RIDE.pace;
        // how long into the ride a point of the city, so far up, is there
        const there = (ward: Parameters<typeof placeOf>[0], up: number) => {
            const [x, , z] = placeOf(ward).centre;
            return RIDE_STAGE.from + builtAt(RIDE_STAGE.focus, [x, up, z], RIDE_STAGE.shape) + BUILD.pop;
        };
        const looking = RIDE_LOOKS.find((k) => k.round > 40)!.at;
        for (const ward of ['tower', 'ledger-quarter', 'derived-yards', 'west-bank'] as const) {
            expect(there(ward, HEIGHTS[ward]), ward).toBeGreaterThan(looking + 8);
            expect(there(ward, HEIGHTS[ward]), ward).toBeLessThan(tunnel);
        }
        // the tower is still climbing in the last stretch
        expect(there('tower', HEIGHTS.tower)).toBeGreaterThan(tunnel - 6);
    });
});

describe('the circuit skyline on the way in', () => {
    it('is all up before the train goes into the tunnel', () => {
        const tunnel = (RIDE.from - STOP - LINE.tunnel) / RIDE.pace;
        for (const g of GIANTS) {
            const at = WATERFRONT_FRAME.at([g.u, g.high, g.s]);
            const there = RIDE_STAGE.from + builtAt(RIDE_STAGE.focus, at, RIDE_STAGE.shape) + BUILD.pop;
            expect(there, g.kind).toBeLessThan(tunnel);
        }
    });
});

describe('the bridge on the way in', () => {
    const seconds = (t: number) => sinceBridge(rideAt(t));
    const times = Array.from({ length: 350 }, (_, i) => i * 0.1);
    const starts = times.find((t) => seconds(t) > 0)!;

    it('is not begun until the town beside it is being laid ahead of the train', () => {
        expect(BRIDGE_AT).toBe(SPAN_BRIDGE.across);
        expect(Math.abs(CARRIAGE[0] + rideAt(starts) - STOP - BRIDGE_AT - AHEAD.lead)).toBeLessThan(RIDE.pace * 0.1);
        // well after the far city has started to rise
        expect(starts).toBeGreaterThan(RIDE_STAGE.from + 12);
    });

    it('is whole before the train goes into the tunnel', () => {
        const tunnel = (RIDE.from - STOP - LINE.tunnel) / RIDE.pace;
        const { focus, shape } = WATERFRONT_BUILD;
        const [x, , z] = focus;
        // the farthest and tallest of it
        const last = reachedAt(focus, [x - 900, 300, z], shape) + BUILD.pop;
        expect(starts + last).toBeLessThan(tunnel);
    });
});
