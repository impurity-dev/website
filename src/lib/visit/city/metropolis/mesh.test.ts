import { beforeAll, describe, expect, it } from 'vitest';
import { hops, LANDMARKS, LINKS, mesh, route } from '#lib/visit/city/metropolis/nav/nav';
import { integration } from '#lib/_test/integration';

describe('the city’s mesh', () => {
    // the mesh is built once and shared: its cost is not a test's
    beforeAll(() => {
        mesh();
    });

    integration('has a hop each way for every link, between landmarks that exist', () => {
        const ids = new Set(LANDMARKS.map((l) => l.id));
        for (const link of LINKS()) {
            expect(ids.has(link.from) && ids.has(link.to)).toBe(true);
            expect(mesh().hop(link.from, link.to)).toBeDefined();
            expect(mesh().hop(link.to, link.from)).toBeDefined();
        }
    });

    it('joins each hop’s ends: a way’s legs are one unbroken line', () => {
        for (const id of mesh().waypoints)
            for (const next of mesh().neighbours(id)) {
                const { legs } = mesh().hop(id, next)!;
                const [first, last] = [legs[0].points[0], legs.at(-1)!.points.at(-1)!];
                expect(first).toBeDefined();
                expect(last).toBeDefined();
                legs.slice(1).forEach((l, i) => expect(l.points[0]).toEqual(legs[i].points.at(-1)));
            }
    });

    it('is what `hops` and `route` answer from', () => {
        const path = hops('plaza:harbour', 'plaza:service-row')!;
        expect(path).toEqual(mesh().itinerary('plaza:harbour', 'plaza:service-row'));
        expect(route('plaza:harbour', 'plaza:service-row')).toEqual(
            mesh()
                .hopsAlong(path)
                .flatMap((h) => h.legs)
        );
        expect(route('plaza:harbour', 'plaza:harbour')).toEqual([]);
    });
});
