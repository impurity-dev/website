import { describe, expect, it } from 'vitest';
import { circuitBlocks, GIANTS, PARTS, SKYLINE } from './circuits';
import { TOWNS, townPoints } from '#lib/visit/city/metropolis/wards/towns';
import { LANES } from '#lib/visit/city/metropolis/life/city-traffic';
import { FAR_SHORE, FAR_TOWERS, waterfrontBlocks, WATERFRONT_FRAME } from '#lib/visit/city/metropolis/skyline/waterfront';
import { integration } from '#lib/_test/integration';

const blocks = circuitBlocks();
const cell = (x: number, z: number) => `${Math.round(x / 8)},${Math.round(z / 8)}`;
const footprint = new Set(
    blocks.map((b) => {
        const [x, , z] = WATERFRONT_FRAME.at(b.at);
        return cell(x, z);
    })
);

describe('the circuit skyline', () => {
    it('has every kind of part, several of each, and no two alike side by side', () => {
        for (const kind of PARTS) expect(GIANTS.filter((g) => g.kind === kind).length).toBeGreaterThanOrEqual(3);
        GIANTS.slice(1).forEach((g, i) => expect(g.kind).not.toBe(GIANTS[i].kind));
        // and each is really built where it says it is, near to as high as it says
        for (const g of GIANTS) {
            const mine = blocks.filter((b) => Math.abs(b.at[0] - g.u) < g.wide / 2 + 8 && Math.abs(b.at[2] - g.s) < g.wide / 2 + 8);
            expect(mine.length, g.kind).toBeGreaterThan(40);
            expect(Math.max(...mine.map((b) => b.at[1])), g.kind).toBeGreaterThan(g.high * 0.8);
        }
    });

    it('is huge, and taller the farther back it stands', () => {
        const tallest = SKYLINE.rows.map(({ u }) => Math.max(...GIANTS.filter((g) => Math.abs(g.u - u) < 20).map((g) => g.high)));
        for (const g of GIANTS) expect(g.high).toBeGreaterThanOrEqual(60);
        tallest.slice(1).forEach((high, i) => expect(high).toBeGreaterThan(tallest[i]));
    });

    integration('stands beyond the far shore, behind it from the train', () => {
        for (const b of blocks) expect(b.at[0]).toBeLessThan(FAR_SHORE.u[0] + 20);
        expect(FAR_TOWERS.length).toBeGreaterThan(0);
        expect(waterfrontBlocks().length).toBeGreaterThan(0);
    });

    integration('runs into none of the wards you walk, and leaves the boats their water', () => {
        const wards = TOWNS.flatMap(townPoints);
        expect(wards.filter(([x, , z]) => footprint.has(cell(x, z))).length).toBe(0);
        for (const [a, b] of LANES.map((way) => [way[0], way[1]]))
            for (let k = 0; k <= 1; k += 0.01) expect(footprint.has(cell(a[0] + (b[0] - a[0]) * k, a[2] + (b[2] - a[2]) * k))).toBe(false);
    });

    it('stays light enough to draw', () => {
        expect(blocks.length).toBeLessThan(60000);
    });
});
