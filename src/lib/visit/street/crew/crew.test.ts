import { describe, expect, it } from 'vitest';
import { CREW, CREW_WHO, crewAt, crewPoints, KEEP, LASER, laserTime, missed } from './crew';

const eye: [number, number, number] = [10, 2, 5];

describe('VESPER and ORIN above you', () => {
    it('hover ahead, above and on either side of the way you look, never over your head', () => {
        const [v, o] = CREW_WHO.map((who) => crewAt(who, eye, [10, 2, 105], 0));
        // looking along +z, your right is +x: VESPER on the left, ORIN on the right
        expect(v.at[0]).toBeLessThan(eye[0] - KEEP.aside + 1);
        expect(o.at[0]).toBeGreaterThan(eye[0] + KEEP.aside - 1);
        for (const one of [v, o]) {
            expect(one.at[2] - eye[2]).toBeCloseTo(KEEP.ahead, 3);
            expect(one.at[1] - eye[1]).toBeGreaterThan(KEEP.above - KEEP.bob - 0.01);
            expect(one.facing).toEqual([0, 1]);
        }
    });

    it('keep to their side whichever way you head, and bob a little over time', () => {
        // heading along +x, your right is -z
        const o = crewAt('orin', eye, [110, 2, 5], 0);
        expect(o.at[2]).toBeLessThan(eye[2] - KEEP.aside + 1);
        expect(o.at[0] - eye[0]).toBeCloseTo(KEEP.ahead, 3);
        const heights = Array.from({ length: 40 }, (_, i) => crewAt('vesper', eye, undefined, i * 0.2).at[1]);
        expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(0.3);
        expect(Math.max(...heights) - Math.min(...heights)).toBeLessThanOrEqual(KEEP.bob * 2 + 1e-9);
    });

    it('are the crew’s own: VESPER amber and hooded, ORIN cyan, two different people', () => {
        expect(CREW.vesper.look.head).toBe('hood');
        expect(CREW.vesper.tint[0]).toBeGreaterThan(CREW.vesper.tint[2]);
        expect(CREW.orin.tint[2]).toBeGreaterThan(CREW.orin.tint[0]);
        expect(CREW.vesper.look.seed).not.toBe(CREW.orin.look.seed);
    });
});

describe('a laser in time', () => {
    it('is aimed at a thing before it reaches you, ORIN after VESPER, and VESPER misses first then settles on it', () => {
        expect(CREW.vesper.aimAt).toBeGreaterThan(CREW.orin.aimAt);
        expect(laserTime('vesper', CREW.vesper.aimAt)).toBe(0);
        expect(laserTime('orin', CREW.vesper.aimAt)).toBeLessThan(0);
        expect(missed('vesper', 0)).toBeGreaterThan(1);
        expect(missed('vesper', LASER.aim + LASER.fire)).toBe(0);
        expect(missed('orin', 0)).toBe(0);
    });
});

describe('where they point', () => {
    const aims = { gap: [1, 2, 3], arches: [4, 5, 6] } as Record<string, [number, number, number]>;

    it('each down the way they advise, and nowhere with no advice', () => {
        expect(crewPoints(['gap', 'arches'], { gap: ['vesper'], arches: ['orin', 'watcher'] }, aims)).toEqual({ vesper: [1, 2, 3], orin: [4, 5, 6] });
        expect(crewPoints(['gap'], { arches: ['orin'] }, aims)).toEqual({});
        expect(crewPoints(undefined, {}, aims)).toEqual({});
    });
});
