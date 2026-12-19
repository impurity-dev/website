import { describe, expect, it } from 'vitest';
import { screens } from '#lib/_test/mount';
import City from './City.svelte';

const { show } = screens();

describe('City', () => {
    it('is the same city every time: towers with their windows lit', () => {
        const a = show(City, { darkness: 0, shake: 0 }).innerHTML;
        const b = show(City, { darkness: 0, shake: 0 }).innerHTML;

        expect(a).toBe(b);
        expect(a.match(/<rect/g)!.length).toBeGreaterThan(100);
    });

    it('goes dark as it is lost, and opens the eye wider', () => {
        const calm = show(City, { darkness: 0, shake: 0 }).innerHTML;
        const lost = show(City, { darkness: 100, shake: 0 }).innerHTML;

        expect(lost).not.toBe(calm);
    });

    it('is shaken once on each mistake', () => {
        const still = show(City, { darkness: 20, shake: 0 }).innerHTML;
        const shaken = show(City, { darkness: 20, shake: 3 }).innerHTML;

        expect(shaken).not.toBe(still);
    });
});
