/**
 * The arcade's spots as ground in the one world: its own table (`visit/arcade`), carried into
 * the street's building (`arcadeFrame`) and joined to the street at its door, so that the
 * feet walk in and out through the doorway.
 */
import { bearing, level, looking } from '#lib/engine/cameras/head';
import type { Pose } from '#lib/engine/cameras/director';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { Layout, type Route } from '#lib/kit/waypoints';
import { ARCADE_ROUTES, ARCADE_SPOTS, ARCADE_STANDS, ARCADE_THINGS, type ArcadeSpot } from '#lib/visit/arcade';
import { standAt, STREET_EYES, STREET_LAYOUT } from '#lib/visit/street';
import { arcadeFrame } from '#lib/visit/street/world';

/** A stand inside the arcade: one of its spots. */
export type ArcadeStand = `arcade:${ArcadeSpot}`;

export const isArcadeStand = (stand: unknown): stand is ArcadeStand => typeof stand === 'string' && stand.startsWith('arcade:');

/** The waypoint on the street where the arcade's ground is joined to it. */
export const OUTSIDE = 'outside';

/** The feet's height: the street's own, so that walking in is level. */
const FEET_Y = STREET_LAYOUT.waypoint('door').at[1];

const floorAt = ([x, , z]: Vec3Tuple): Vec3Tuple => {
    const [wx, , wz] = arcadeFrame.at([x, 0, z]);
    return [wx, FEET_Y, wz];
};

/** Where a thing in the arcade is, in the world (nothing: no such thing). */
export const arcadeThingAt = (id: string): Vec3Tuple | undefined => {
    const thing = ARCADE_THINGS.find((t) => t.id === id);
    return thing && arcadeFrame.at(thing.at);
};

/** Where the eyes are at a spot, and what they rest on. */
export const arcadeStandAt = (stand: ArcadeStand): Pose => {
    const spot = stand.slice('arcade:'.length) as ArcadeSpot;
    const [x, y, z] = floorAt(ARCADE_STANDS[spot].feet);
    const eye: Vec3Tuple = [x, y + STREET_EYES, z];
    const target = arcadeFrame.at(ARCADE_STANDS[spot].faces);
    // from the deck over the track the head is tipped right down, to take the whole loop in
    if (spot === 'gokarts') {
        const { yaw, pitch, reach } = bearing({ position: eye, target });
        return looking(eye, yaw, Math.max(-0.75, pitch), reach);
    }
    return level(eye, target);
};

// eslint-disable-next-line no-restricted-syntax -- pure data built once from a table, not a service
export const ARCADE_GROUND = new Layout({
    table: {
        waypoints: {
            ...Object.fromEntries(
                ARCADE_SPOTS.map((spot) => [
                    spot,
                    {
                        at: floorAt(ARCADE_STANDS[spot].feet),
                        look: arcadeFrame.at(ARCADE_STANDS[spot].faces)
                    }
                ])
            ),
            [OUTSIDE]: { at: STREET_LAYOUT.waypoint('door').at, look: standAt('door').target }
        },
        ways: [{ from: OUTSIDE, to: 'door' }, ...ARCADE_ROUTES.map((route: Route) => ({ ...route, via: route.via?.map(floorAt) }))]
    }
});
