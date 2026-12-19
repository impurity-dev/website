import { describe, expect, it } from 'vitest';
import { RADIUS, zones } from './zones';

describe('zones', () => {
    it('has each open stretch once, named for its hunter and way, with the marks end to end', () => {
        const all = zones();

        expect(new Set(all.map((z) => z.id)).size).toBe(all.length);
        for (const z of all) {
            expect(z.id).toBe(`${z.hunter}:${z.way}`);
            expect(z.radius).toBe(RADIUS);
            expect(z.line.length).toBeGreaterThan(2);
        }
    });

    it('is worked out once and handed back the same', () => {
        expect(zones()).toBe(zones());
    });

    it('holds one stretch back until the walk is learned: the causeway, held to the far half', () => {
        const later = zones().filter((z) => z.later);

        expect(later.map((z) => z.way)).toEqual(['causeway']);
    });

    it('spans the stretch about its middle, at the height of the feet, the marks a step apart', () => {
        for (const z of zones()) {
            const first = z.line[0].at;
            const last = z.line[z.line.length - 1].at;
            const span = Math.hypot(last[0] - first[0], last[2] - first[2]);

            expect(span, z.id).toBeGreaterThan(RADIUS);
            expect(span, z.id).toBeLessThanOrEqual(RADIUS * 2 + 1e-6);
            expect(Math.hypot(...z.line[0].across), z.id).toBeCloseTo(1);
        }
    });

    it('offers cover only where a drone hunts', () => {
        for (const z of zones()) if (z.cover) expect(z.hunter, z.id).toBe('drone');
    });

    it('has both hunters about', () => {
        expect(new Set(zones().map((z) => z.hunter))).toEqual(new Set(['eye', 'drone']));
    });
});
