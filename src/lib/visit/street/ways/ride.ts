/**
 * Riding in: how the town is built as the train comes to it, how thin the air is while you ride
 * in the open, and when the bridge over the water goes up. The street reads these as the train
 * moves; nothing here knows the street's drawing.
 */
import type { Vec3Tuple } from '#lib/engine/math/math';
import { STREET_SITE } from '#lib/kit/atlas';
import { AHEAD } from '#lib/visit/street/rail/rail-approach';
import { FLOOR, LINE, STOP } from '#lib/visit/street/street';
import { CARRIAGE, RIDE, rideAt } from '#lib/visit/street/ways/train';

/** The air while you ride in the open: thin enough to see the city from very far off. */
export const RIDE_AIR = 0.0006;
/** And how thick the banks of fog rolling through it are then (the city's own are 1). */
export const RIDE_BANKS = 0.3;

/**
 * How the city is built while you watch it from the train, by the train's own clock so that it
 * goes up as you come to it: `from` seconds into the ride it begins at the harbour and works out
 * to its far end, the tall ones climbing longest, the last done as the tunnel comes.
 */
export const RIDE_STAGE = {
    from: 5.2,
    focus: [STREET_SITE.away[0], FLOOR, STREET_SITE.away[1]] as Vec3Tuple,
    shape: { hold: 0, travel: 100, reach: 1240, rise: 36, ease: 700, scatter: 3 }
};

/**
 * How far along the line the bridge over the water crosses (the city draws it): it is built as
 * the town beside it is, once the train is `AHEAD.lead` short of it.
 */
export const BRIDGE_AT = 520;

/** Seconds since the train, `offset` along the line, came up on the bridge (negative: not yet). */
export const sinceBridge = (offset: number) => (BRIDGE_AT + AHEAD.lead - (CARRIAGE[0] + offset - STOP)) / RIDE.pace;

/** How the city is built as seen from the train `clock` seconds into the ride. */
export const rideStaging = (clock: number) => ({
    focus: RIDE_STAGE.focus,
    shape: RIDE_STAGE.shape,
    elapsed: Math.max(0, clock - RIDE_STAGE.from),
    beside: sinceBridge(rideAt(clock))
});

/** How thick the air is riding in the open: thick again once in the tunnel, where the change cannot be seen. */
export const rideAir = (run: string | undefined, offset: number | undefined) => {
    if (run !== 'riding' || offset === undefined) return undefined;
    return CARRIAGE[0] + offset - STOP > LINE.tunnel ? RIDE_AIR : undefined;
};
