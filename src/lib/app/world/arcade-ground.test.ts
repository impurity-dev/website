import { describe, expect, it } from 'vitest';
import { NavAgent, groundOf } from '#lib/kit/waypoints';
import { ARCADE_SPOTS, ARCADE_STANDS } from '#lib/visit/arcade';
import { DOORS, ROOM, WINDOW } from '#lib/visit/arcade/room/room';
import { ARCADE, ARCADE_ROOM, ARCADE_WINDOW } from '../../visit/street/layout';
import { standAt, STREET_LAYOUT } from '#lib/visit/street';
import { arcadeFrame } from '#lib/visit/street/world';
import { ARCADE_GROUND, arcadeStandAt, OUTSIDE } from './arcade-ground';

describe('the arcade in its building', () => {
    it('is the size the street leaves for it, its doorway and window where the front’s are', () => {
        expect([ROOM.left, ROOM.right]).toEqual([-ARCADE_ROOM.half, ARCADE_ROOM.half]);
        expect([ROOM.back, ROOM.ceiling]).toEqual([ARCADE_ROOM.deep, ARCADE_ROOM.high]);
        expect(DOORS).toEqual({ x: 0, ...ARCADE.door });
        // the room's x runs against the street's across
        const { from, to, low, high } = ARCADE_WINDOW;
        expect(WINDOW).toEqual({ from: -to, to: -from, low, high });
    });

    it('is turned into the world, never mirrored: the writing on its screens reads', () => {
        const { x, z } = arcadeFrame;
        // as the world's own axes are: x to the right of z
        expect(z[2] * x[0] - z[0] * x[2]).toBeCloseTo(1);
        const o = arcadeFrame.at([0, 0, 0]);
        const along = arcadeFrame.at([1, 0, 0]);
        for (let i = 0; i < 3; i++) expect(along[i] - o[i]).toBeCloseTo(x[i]);
    });

    it('is joined to the street at its door', () => {
        expect(ARCADE_GROUND.waypoint(OUTSIDE).at).toEqual(STREET_LAYOUT.waypoint('door').at);
        for (const spot of ARCADE_SPOTS) expect(ARCADE_GROUND.navMesh.itinerary(OUTSIDE, spot), spot).toBeDefined();
        expect(arcadeStandAt('arcade:door').position[1]).toBeCloseTo(standAt('door').position[1]);
        expect(ARCADE_GROUND.waypoint('claw').at[0]).toBeCloseTo(arcadeFrame.at(ARCADE_STANDS.claw.feet)[0]);
    });

    it('is walked into through the doorway', () => {
        const feet = new NavAgent({
            ground: groundOf(ARCADE_GROUND, {
                id: 'test-feet',
                start: OUTSIDE,
                speeds: { walk: 11, run: 22, ride: 11 }
            })
        });
        const [ox, , oz] = arcadeFrame.at([0, 0, 0]);
        feet.go('door');
        for (let t = 0; t < 20 && feet.node !== 'door'; t += 1 / 60) {
            feet.step(1 / 60);
            const across = (feet.at[0] - ox) * arcadeFrame.x[0] + (feet.at[2] - oz) * arcadeFrame.x[2];
            expect(Math.abs(across)).toBeLessThan(DOORS.half);
        }
        expect(feet.node).toBe('door');
    });
});
