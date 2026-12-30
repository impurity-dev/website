import { describe, expect, it } from 'vitest';
import { AHEAD } from '#lib/visit/street/rail/rail-approach';
import { sinceLaid, townHolograms } from './street-holograms';

describe('the town’s holograms along the line', () => {
    it('hangs several, each further along the line than the last, in the same places each time', () => {
        const all = townHolograms();

        expect(all.length).toBeGreaterThan(3);
        expect(all.map((h) => h.along)).toEqual([...all.map((h) => h.along)].sort((a, b) => a - b));
        expect(townHolograms().map((h) => h.hologram.transform)).toEqual(all.map((h) => h.hologram.transform));
    });

    it('turns each back up the line toward whoever is coming, each a hologram of a size and a colour', () => {
        for (const { hologram: h } of townHolograms()) {
            expect(Number.isFinite(h.transform.rotation[1])).toBe(true);
            expect(h.wide).toBeGreaterThan(0);
            expect(h.high).toBeGreaterThan(h.wide);
            expect(h.tint).toHaveLength(3);
        }
    });
});

describe('sinceLaid', () => {
    const [h] = townHolograms();

    it('has long been there when no train is laying it', () => {
        expect(sinceLaid(h, undefined)).toBe(Infinity);
    });

    it('is not yet while the train is far off, and goes up as the train comes on', () => {
        const far = sinceLaid(h, h.along + AHEAD.lead + 500);
        const near = sinceLaid(h, h.along + AHEAD.lead - 100);
        const past = sinceLaid(h, h.along - 100);

        expect(far).toBeLessThan(0);
        expect(near).toBeGreaterThan(far);
        expect(past).toBeGreaterThan(near);
    });
});
