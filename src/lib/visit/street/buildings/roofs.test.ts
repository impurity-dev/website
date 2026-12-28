import { describeCubes, cubesOf } from '#lib/_test/cubes';
import { FINE, FLOOR } from '#lib/visit/street/layout';
import { describe, expect, it } from 'vitest';
import { ESCAPE, LADDER, roofs, STOREY } from './roofs';

describeCubes('the roofs: roofs', () => cubesOf(roofs));

describe('the fire escape: a ladder, then stairs, to the roof (plan 07)', () => {
    const cubes = cubesOf(roofs);
    const along = cubes.filter((c) => Math.abs(c.at[2] - LADDER.s) < 0.2 && Math.abs(c.at[0] - LADDER.u) <= LADDER.wide + 0.1);

    it('has a ladder up the first landing’s near end: rungs from the ground to its height, two rails', () => {
        const ys = along.map((c) => c.at[1]);
        expect(Math.min(...ys)).toBeLessThan(FLOOR + 1);
        expect(Math.max(...ys)).toBeGreaterThan(FLOOR + STOREY);
        expect(along.length).toBeGreaterThan(40);
    });

    it('goes up by a flight of stairs a storey, the last of them to the roof, and no ladder from the top landing', () => {
        const { s0, s1, face, out } = ESCAPE;
        // treads between two storeys' landings: a rise a storey, spread along the way
        const tread = (floor: number) =>
            cubes.filter(
                (c) =>
                    c.at[1] > FLOOR + floor * STOREY &&
                    c.at[1] < FLOOR + (floor + 1) * STOREY - 0.2 &&
                    Math.abs(c.at[0] - face) < 5 &&
                    c.at[2] > s0 &&
                    c.at[2] < s1 &&
                    Math.sign(face - c.at[0]) === -out
            );
        for (const floor of [1, 2, 3]) {
            const rises = new Set(tread(floor).map((c) => Math.round(c.at[1] * 2)));
            expect(rises.size, `flight ${floor}`).toBeGreaterThan(8);
        }
        // the top: nothing climbs the wall from the third landing on a ladder's single file of rungs
        const top = FLOOR + 4 * STOREY;
        const rungs = cubes.filter(
            (c) => c.at[1] > FLOOR + 3 * STOREY + 3 && c.at[1] < top && Math.abs(c.at[0] - (face + (out * FINE) / 4)) < 0.1 && Math.abs(c.at[2] - (s1 - 1.5)) < 0.1
        );
        expect(rungs).toHaveLength(0);
    });
});
