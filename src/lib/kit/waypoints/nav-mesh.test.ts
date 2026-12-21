import { describe, expect, it } from 'vitest';
import { turnedAbout } from './waypoint-legs';
import { NavMesh } from './nav-mesh';

const leg = (a: number, b: number) => ({
    kind: 'walk' as const,
    points: [[a, 0, 0] as [number, number, number], [b, 0, 0] as [number, number, number]]
});

describe('the waypoint mesh', () => {
    it('walks a hop either way, the legs turned about', () => {
        const m = new NavMesh({ links: [{ from: 'a', to: 'b', legs: [leg(0, 5), leg(5, 9)] }] });
        expect(m.neighbours('a')).toEqual(['b']);
        expect(m.neighbours('b')).toEqual(['a']);
        const back = m.hop('b', 'a')!;
        expect(back.legs).toEqual(turnedAbout(m.hop('a', 'b')!.legs));
        expect(back.legs[0].points[0]).toEqual([9, 0, 0]);
        expect(m.hop('a', 'c')).toBeUndefined();
    });

    it('asks for no legs to make the mesh: only the ends, the legs when they are walked', () => {
        let asked = 0;
        const link = {
            from: 'a',
            to: 'b',
            get legs() {
                asked += 1;
                return [leg(0, 5)];
            }
        };
        const m = new NavMesh({ links: [link] });
        expect(m.neighbours('a')).toEqual(['b']);
        expect(m.itinerary('a', 'b')).toEqual(['a', 'b']);
        expect(asked).toBe(0);
        expect(m.hop('b', 'a')!.legs[0].points[0]).toEqual([5, 0, 0]);
        expect(asked).toBe(1);
    });

    it('finds the fewest hops, and says so when there is no way', () => {
        const m = new NavMesh({
            links: [
                { from: 'a', to: 'b', legs: [] },
                { from: 'b', to: 'c', legs: [] },
                { from: 'a', to: 'd', legs: [] },
                { from: 'd', to: 'e', legs: [] },
                { from: 'e', to: 'c', legs: [] },
                { from: 'x', to: 'y', legs: [] }
            ]
        });
        expect(m.itinerary('a', 'c')).toEqual(['a', 'b', 'c']);
        expect(m.itinerary('c', 'a')).toEqual(['c', 'b', 'a']);
        expect(m.itinerary('a', 'a')).toEqual(['a']);
        expect(m.itinerary('a', 'y')).toBeUndefined();
        expect(m.hopsAlong(['a', 'b', 'c']).map((h) => `${h.from}>${h.to}`)).toEqual(['a>b', 'b>c']);
    });
});
