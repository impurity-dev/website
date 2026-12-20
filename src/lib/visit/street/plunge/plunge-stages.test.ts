import { describe, expect, it } from 'vitest';
import { LEG_SECONDS, platformOf } from './plunge';
import { stages } from './plunge-stages';

describe('the fall’s platforms and portals', () => {
    it('has a platform and a portal for each of the fall’s three parts', () => {
        const all = stages();

        expect(all).toHaveLength(6);
        for (const part of [0, 1, 2]) expect(all.filter((s) => s.part === part).map((s) => s.kind)).toEqual(['platform', 'portal']);
    });

    it('holds each platform from the start of its part for one leg of the fall', () => {
        for (const s of stages().filter((x) => x.kind === 'platform')) {
            expect(s.from).toBe(platformOf(s.part).start);
            expect(s.to - s.from).toBeCloseTo(LEG_SECONDS);
        }
    });

    it('opens each portal before the leap and sinks it away after, inside its part', () => {
        for (const s of stages().filter((x) => x.kind === 'portal')) {
            const platform = stages().find((x) => x.kind === 'platform' && x.part === s.part)!;

            expect(s.from).toBeGreaterThan(platform.from);
            expect(s.to).toBeGreaterThan(s.from);
        }
    });

    it('makes each mover play once on the beat’s clock: a way of two points, a hair long, and the fall in its height', () => {
        for (const s of stages()) {
            const [a, b] = s.mover.way;

            expect(s.mover.way).toHaveLength(2);
            expect(Math.hypot(a[0] - b[0], a[2] - b[2])).toBeLessThan(0.5);
            expect(b[1]).toBeLessThan(a[1]);
            expect(s.mover.from).toBeCloseTo(-s.mover.speed * s.from);
        }
    });

    it('builds a stepped ramp of plates for a platform and two rings of cubes for a portal', () => {
        const all = stages();
        const platform = all.find((s) => s.kind === 'platform')!;
        const portal = all.find((s) => s.kind === 'portal')!;

        expect(platform.mover.parts.length).toBeGreaterThan(20);
        expect(portal.mover.parts).toHaveLength(48);
        expect(new Set(portal.mover.parts.map((p) => p.material)).size).toBe(1);
    });

    it('is the same each time', () => {
        expect(stages()).toEqual(stages());
    });
});
