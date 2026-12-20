import { describe, expect, it } from 'vitest';
import { Blocks } from '#lib/engine/voxels/town';
import { approachBlocks } from './rail-approach';
import { entrance, HOUSE, towered, TOWERS, WELCOME, WELCOME_FACE, welcomeLamps } from './entrance';
import { FLOOR, RAIL } from '#lib/visit/street/layout';
import { inBore } from './station';
import { ROADS } from '#lib/visit/street/ways/traffic';

const built = () => {
    const blocks = new Blocks({ origin: [0, FLOOR, 0] });
    blocks.keepOut = inBore;
    entrance(blocks);
    return blocks.out;
};

describe('the building the line runs into', () => {
    it('stands out of its own face: ribs, a portal and setbacks, not a flat wall', () => {
        const proud = built().filter((b) => b.at[0] > HOUSE.face && Math.abs(b.at[2] - RAIL.s) < 22);
        expect(new Set(proud.map((b) => b.at[0])).size).toBeGreaterThan(3);
        expect(Math.max(...built().map((b) => b.at[1]))).toBeGreaterThan(HOUSE.top + 30);
        expect(built().filter((b) => inBore(...b.at))).toEqual([]);
    });

    it('has towers beside it, off the roads, with the town’s ground left to them', () => {
        expect(TOWERS.filter((t) => t.high > 40).length).toBeGreaterThan(4);
        for (const road of ROADS.from) expect(towered(HOUSE.face, 220, -road - ROADS.lane, -road + ROADS.lane)).toBe(false);
        const through = approachBlocks().filter(
            (b) =>
                b.at[1] > FLOOR + 3 &&
                b.at[1] < RAIL.y &&
                TOWERS.some(({ u, d }) => b.at[0] > u[0] + 1.5 && b.at[0] < u[1] - 1.5 && b.at[2] - RAIL.s > d[0] + 1.5 && b.at[2] - RAIL.s < d[1] - 1.5)
        );
        expect(through).toEqual([]);
    });
});

describe('the tower that welcomes you', () => {
    it('stands well out along the line before the bend, taller than the tunnel’s building, clear of the roads', () => {
        expect(WELCOME.u[0]).toBeGreaterThan(HOUSE.face + 40);
        expect(WELCOME.u[1]).toBeLessThanOrEqual(250);
        expect(WELCOME.high + FLOOR).toBeGreaterThan(HOUSE.top + 31.5 + 18);
        for (const road of ROADS.from) expect(WELCOME.d[1] > -road - ROADS.lane && WELCOME.d[0] < -road + ROADS.lane, `road ${road}`).toBe(false);
    });

    it('has a billboard standing well out from the tower on arms, and nothing of the wall in the gap', () => {
        const { jut, board, arms } = WELCOME_FACE;
        const gap = built().filter((b) => b.at[0] > WELCOME.u[1] + 3 && b.at[0] < WELCOME.u[1] + jut - 1 && b.at[1] > FLOOR + 80);
        // only the arms cross it: a few at the foot and head of the board, none else
        expect(gap.length).toBeGreaterThan(0);
        for (const b of gap) {
            const d = b.at[2] - RAIL.s;
            expect(
                arms.some((a) => d >= a - 1 && d <= a + 3),
                `arm at ${d}`
            ).toBe(true);
        }
        const slab = built().filter((b) => b.at[0] > WELCOME.u[1] + jut && b.at[0] < WELCOME_FACE.u && b.at[1] > FLOOR + board.up[0] + 2);
        expect(slab.length).toBeGreaterThan(100);
        // wider than the tower, so that its words may be big
        const across = Math.max(...slab.map((b) => b.at[2])) - Math.min(...slab.map((b) => b.at[2]));
        expect(across).toBeGreaterThan(WELCOME.d[1] - WELCOME.d[0] + 30);
    });

    it('has small lamps along the foot of the board, in front of its face, under the lowest line', () => {
        const lamps = welcomeLamps();
        expect(lamps).toHaveLength(WELCOME_FACE.lamps.count);
        for (const [u, y, s] of lamps) {
            expect(u).toBeGreaterThan(WELCOME_FACE.u);
            expect(y).toBeLessThan(FLOOR + WELCOME_FACE.board.up[0]);
            expect(s - RAIL.s).toBeGreaterThan(WELCOME_FACE.board.d[0]);
            expect(s - RAIL.s).toBeLessThan(WELCOME_FACE.board.d[1]);
        }
        expect(built().filter((b) => Math.abs(b.at[0] - lamps[0][0]) < 2 && b.at[1] < FLOOR + 92 && b.at[1] > FLOOR + 85).length).toBeGreaterThan(0);
    });
});
