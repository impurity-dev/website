import { describe, expect, it } from 'vitest';
import { seededRandom } from '#lib/_test/random';
import { PLACES } from './places-fixture';
import { corrupted, floodAt, flooded, grown, kindsOf, made, materialAt } from './material';
import { HALL } from '#lib/visit/city/places/layouts/archive';

describe('what a place is made of', () => {
    it.each(Object.entries(PLACES))('%s mixes at least two kinds', (id, layout) => {
        const kinds = kindsOf([...layout.scenery, ...layout.props.flatMap((p) => p.voxels)]);
        expect(kinds.size, [...kinds].join()).toBeGreaterThanOrEqual(2);
        if (id === 'experience') expect([...kinds].sort()).toEqual(['corrupted', 'grown', 'real']);
    });

    it('marks every cube of every place as one of the three', () => {
        for (const layout of Object.values(PLACES))
            for (const v of [...layout.scenery, ...layout.props.flatMap((p) => p.voxels)]) expect(['real', 'grown', 'corrupted'], JSON.stringify(v.p)).toContain(v.kind);
    });

    it('leaves the Archive real at the way in, corrupted between, grown at the core', () => {
        expect([0.05, 0.5, 0.95].map(materialAt)).toEqual(['real', 'corrupted', 'grown']);
        const end = 400;
        expect(floodAt(HALL.start, HALL.start, end)).toBe(0);
        expect(floodAt(end + 9, HALL.start, end)).toBe(1);
        const cubes = [HALL.start + 1, (HALL.start + end) / 2, end - 1].map((x) => ({
            p: [x, 0, 0] as [number, number, number],
            c: [1, 1, 1] as [number, number, number]
        }));
        expect(flooded(cubes, HALL.start, end, seededRandom(2)).map((v) => v.kind)).toEqual(['real', 'corrupted', 'grown']);
    });

    it('slips and whitens corrupted cubes, and roots and rusts grown ones', () => {
        const cube = {
            p: [0, 0, 0] as [number, number, number],
            c: [0.2, 0.2, 0.2] as [number, number, number]
        };
        const cubes = Array.from({ length: 60 }, () => ({ ...cube }));
        const bad = corrupted(cubes, seededRandom(4), 1);
        expect(bad.some((v) => v.p.some((n) => n !== 0))).toBe(true);
        expect(bad.some((v) => v.c[2] > 0.9)).toBe(true);
        expect(grown(cubes, seededRandom(4)).every((v) => v.c[0] > v.c[2])).toBe(true);
        expect(made('real', cubes).every((v) => v.kind === 'real')).toBe(true);
    });
});
