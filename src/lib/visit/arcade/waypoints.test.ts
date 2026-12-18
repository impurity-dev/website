import { describe, expect, it } from 'vitest';
import { NavAgent, groundOf } from '#lib/kit/waypoints';
import { CABINETS, ROW_Z, SPOTS, STANDS } from '#lib/visit/arcade/room/room';
import { ARCADE_LAYOUT } from '#lib/visit/arcade/room/walkways';

describe('the arcade’s waypoints', () => {
    it('stand where the spots are, each reachable from the doors', () => {
        for (const spot of SPOTS) {
            expect(ARCADE_LAYOUT.waypoint(spot).at).toEqual(STANDS[spot].feet);
            expect(ARCADE_LAYOUT.navMesh.itinerary('door', spot), spot).toBeDefined();
        }
    });

    it('never lead through the row of cabinets', () => {
        const [left, right] = [CABINETS[0].x - 2, CABINETS.at(-1)!.x + 2];
        for (const id of ARCADE_LAYOUT.navMesh.waypoints)
            for (const next of ARCADE_LAYOUT.navMesh.neighbours(id))
                for (const leg of ARCADE_LAYOUT.navMesh.hop(id, next)!.legs)
                    for (let i = 1; i < leg.points.length; i++) {
                        const [a, b] = [leg.points[i - 1], leg.points[i]];
                        for (let t = 0; t <= 1; t += 0.02) {
                            const [x, z] = [a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t];
                            expect(x >= left && x <= right && Math.abs(z - ROW_Z) < 1.5, `${id}>${next}`).toBe(false);
                        }
                    }
    });

    it('walks round the end of the row to the booth behind it in one way, never straight through', () => {
        // one direct way, round the end of the row, not a string of stops with a turn at each
        expect(ARCADE_LAYOUT.navMesh.itinerary('row', 'booth')).toEqual(['row', 'booth']);
        const feet = new NavAgent({
            ground: groundOf(ARCADE_LAYOUT, {
                id: 'arcade-feet',
                start: 'row',
                speeds: { walk: 11, run: 22, ride: 11 }
            })
        });
        feet.go('booth');
        for (let t = 0; t < 20 && feet.node !== 'booth'; t += 1 / 60) {
            feet.step(1 / 60);
            const [x, z] = [feet.at[0], feet.at[2]];
            expect(x >= -8 && x <= 11 && Math.abs(z - ROW_Z) < 1.5).toBe(false);
        }
        expect(feet.node).toBe('booth');
    });

    it('turn gently: no sharp corner anywhere on any way', () => {
        for (const id of ARCADE_LAYOUT.navMesh.waypoints)
            for (const next of ARCADE_LAYOUT.navMesh.neighbours(id)) {
                const points = ARCADE_LAYOUT.navMesh.hop(id, next)!.legs.flatMap((l) => l.points);
                for (let i = 1; i < points.length - 1; i++) {
                    const [a, b, c] = [points[i - 1], points[i], points[i + 1]];
                    const turn = Math.abs(Math.atan2(c[0] - b[0], c[2] - b[2]) - Math.atan2(b[0] - a[0], b[2] - a[2]));
                    expect(Math.min(turn, Math.PI * 2 - turn), `${id}>${next} at ${i}`).toBeLessThan(0.9);
                }
            }
    });
});
