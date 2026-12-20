import { describe, expect, it } from 'vitest';
import { EYE_HEIGHT, GROUND, plazaOf } from '#lib/visit/city/metropolis/nav/nav';
import { Kind } from '#lib/engine/voxels/lattice/lattice';
import { CAUSEWAY, EYES, FEET, HARBOUR, SHORE, SHORE_IDS, SHORE_LENGTH, shoreCells } from './shore';
import { groundCells, wreckCells, STATIONS } from './approach';
import { seededRandom } from '#lib/_test/random';

describe('the causeway outside the city', () => {
    it('ends at the harbour’s own plaza, at the city’s own height of feet and eyes', () => {
        HARBOUR.forEach((v, i) => expect(v).toBeCloseTo(plazaOf('harbour')[i]));
        expect([FEET, EYES]).toEqual([GROUND, EYE_HEIGHT]);
    });

    it('runs from the buoy past every wreck to the harbour, in that order', () => {
        const marks = SHORE_IDS.map(CAUSEWAY.distanceTo);
        marks.slice(1).forEach((m, i) => expect(m).toBeGreaterThan(marks[i]));
        expect(CAUSEWAY.distanceTo('harbour')).toBe(SHORE_LENGTH);
        for (const id of SHORE_IDS) expect(CAUSEWAY.pointOn(CAUSEWAY.distanceTo(id)).at).toEqual(SHORE[id]);
    });

    it('is ground under every step of it: no gap in the deck from the buoy to the harbour’s rock', () => {
        const cells = shoreCells();
        for (let s = 0; s < SHORE_LENGTH - 30; s += 2) {
            const { at } = CAUSEWAY.pointOn(s);
            const under = cells.some((c) => Math.hypot(c.at[0] - at[0], c.at[2] - at[2]) < 1.6 && c.at[1] < at[1] && c.at[1] > at[1] - 2);
            expect(under, `at ${s}`).toBe(true);
        }
        expect(cells.some((c) => c.kind === Kind.Road)).toBe(true);
        // and it is drawn, with the rest of what stands on the water
        const drawn = new Set([...wreckCells(seededRandom(1)), ...groundCells()].map((c) => c.at.join()));
        expect(cells.every((c) => drawn.has(c.at.join()))).toBe(true);
    });

    it('is where every station of the approach is: you only ever stand on it', () => {
        const onIt = (p: number[]) => SHORE_IDS.some((id) => Math.hypot(SHORE[id][0] - p[0], SHORE[id][2] - p[2]) < 0.01);
        for (const station of STATIONS) {
            expect(onIt(station.position)).toBe(true);
            expect(station.position[1]).toBeCloseTo(FEET + EYES);
        }
    });
});
