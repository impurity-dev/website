import { describe, expect, it } from 'vitest';
import { placeOf } from '#lib/visit/city/metropolis/nav/plan';
import { cloudCells, colossiCells, LATTICE_WARDS, latticeCells, nearCells, outsideCity, towerEye, wardCells, WILD, wildCells } from './spires';

describe('the tower’s eye', () => {
    it('stands high on the tower’s west face, looking out', () => {
        const eye = towerEye();

        expect(eye.x).toBeLessThan(placeOf('tower').centre[0]);
        expect(eye.y).toBeGreaterThan(100);
        expect(eye.radius).toBeGreaterThan(0);
    });
});

describe('the lattice that grows from the wards', () => {
    it('grows from the wards with ways of their own, and only them', () => {
        expect(LATTICE_WARDS.length).toBeGreaterThan(3);
        for (const ward of LATTICE_WARDS.filter((w) => w !== 'west-bank')) expect(wardCells(ward).length).toBeGreaterThan(0);
        expect(wardCells('harbour')).toEqual([]);
    });

    it('gives a ward the same cells each time, kept so they are made once', () => {
        expect(wardCells(LATTICE_WARDS[0])).toBe(wardCells(LATTICE_WARDS[0]));
    });

    it('is every ward’s cells together, each along its structure from 0 to 1', () => {
        const all = latticeCells();

        expect(all.length).toBe(LATTICE_WARDS.reduce((n, w) => n + wardCells(w).length, 0));
        expect(all.every((c) => c.along >= 0 && c.along <= 1 && c.at.every(Number.isFinite))).toBe(true);
    });
});

const WILD_CELLS = wildCells();

describe('the country round the city', () => {
    it('measures how far a point is outside the city’s box, nothing inside', () => {
        const [x, , z] = placeOf('tower').centre;

        expect(outsideCity(x, z)).toBe(0);
        expect(outsideCity(x + 100000, z)).toBeGreaterThan(90000);
    });

    it('stands spires, masses and strands at every height, far and near, the same each time', () => {
        expect(WILD_CELLS.length).toBeGreaterThan(500);
        expect(wildCells(8, 20).length).toBeGreaterThan(0);
        expect(wildCells(8, 20)).not.toEqual(wildCells(9, 20));
        expect(wildCells(8, 20)).toEqual(wildCells(8, 20));
    });

    it('keeps the far country beyond the near, none of it inside the box', () => {
        for (const cell of WILD_CELLS) expect(outsideCity(cell.at[0], cell.at[2])).toBeGreaterThan(WILD.near * 0.2);
        expect(nearCells().length).toBeGreaterThan(100);
    });

    it('raises great colossi and clouds high above, none beneath the city', () => {
        const colossi = colossiCells();
        const clouds = cloudCells();

        expect(colossi.length).toBeGreaterThan(50);
        expect(colossi.reduce((m, c) => Math.max(m, c.at[1]), 0)).toBeGreaterThan(300);
        expect(clouds.length).toBeGreaterThan(20);
        expect(clouds.reduce((m, c) => Math.min(m, c.at[1]), Infinity)).toBeGreaterThan(0);
    });
});
