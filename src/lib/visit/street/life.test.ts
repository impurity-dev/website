import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { moverAt, moverMatrices } from '#lib/engine/voxels/figures/movers';
import { ABOARD, FOLK, Material } from '#lib/engine/voxels/town';
import { approachBlocks } from '#lib/visit/street/rail/rail-approach';
import { paneMatrices } from '#lib/_test/pane-matrices';
import { trainPanes } from '#lib/visit/street/fx/street-glass';
import { FINE, FLOOR, RAIL, STREET_FRAME, streetPoint } from './layout';
import { bendAt } from '#lib/visit/street/ways/line';
import { figureMatrices } from '#lib/engine/voxels/figures/jointed-figures';
import { J, posedStances, posedFigure } from '#lib/engine/voxels/figures/person';
import { passengerFigures, PASSENGERS } from '#lib/visit/street/folk/passengers';
import { ROADS, townCars } from '#lib/visit/street/ways/traffic';
import { CARRIAGE, SEAT_U, TRAIN, TRAIN_DECK, TRAIN_FLOOR, windowAt, YOUR_DOOR, yourBay, TRAIN_LENGTH } from '#lib/visit/street/ways/train';
import { integration } from '#lib/_test/integration';

describe('the glass in the train’s windows', () => {
    const all = trainPanes();
    const panes = all.filter((p) => !p.roof);

    it('fills every window of both sides, and your own bay with one wide sheet', () => {
        expect(panes.length).toBeGreaterThan(20);
        for (const side of [-1, 1]) {
            const along = panes.filter((p) => Math.sign(p.at[2] - RAIL.s) === side);
            expect(along.length).toBeGreaterThanOrEqual(8);
        }
        const u0 = -TRAIN_LENGTH / 2 + TRAIN.car + TRAIN.gap;
        for (const p of panes) {
            const car = p.at[0] < u0 - TRAIN.gap ? -TRAIN_LENGTH / 2 : u0;
            expect(windowAt(p.at[0], p.at[1], p.at[2], car)).toBe(true);
        }
        const widest = panes.filter((p) => yourBay(p.at[0], p.at[2]));
        expect(widest).toHaveLength(1);
        expect(widest[0].wide).toBeGreaterThan(14);
    });

    it('goes with the train, comes in as it is built, and each door’s with its door', () => {
        const at = (m: Float32Array, i: number) => [m[i * 16 + 12], m[i * 16 + 14]];
        const still = paneMatrices(panes, 0, undefined, 0);
        const moved = paneMatrices(panes, 10, undefined, 0);
        const [a, b] = [at(still, 0), at(moved, 0)];
        expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeCloseTo(10, 3);
        const wide = (m: Float32Array, i: number) => Math.hypot(m[i * 16], m[i * 16 + 2]);
        const door = panes.findIndex((p) => p.door);
        const fixed = panes.findIndex((p) => !p.door);
        const open = paneMatrices(panes, 0, undefined, 1);
        expect(wide(open, door)).toBe(0);
        expect(wide(open, fixed)).toBeCloseTo(panes[fixed].wide);
        expect(wide(paneMatrices(panes, 0, 0, 0), fixed)).toBe(0);
        expect(paneMatrices(panes, undefined, undefined, 0).every((v) => v === 0)).toBe(true);
    });
});

describe('the people on your train', () => {
    const figures = passengerFigures();
    const matrices = figureMatrices(figures, posedStances(PASSENGERS, STREET_FRAME, 0));
    const [x0, , z0] = streetPoint(0, 0, 0);
    const [ax, , az] = STREET_FRAME.z;
    /** Every cube of everyone aboard, back on the street's grid. */
    const cubes = figures
        .flatMap((f, who) => f.parts.map((part) => ({ who, part })))
        .map((c, i) => {
            const [x, y, z] = matrices.subarray(i * 16 + 12, i * 16 + 15);
            const s = (x - x0) * ax + (z - z0) * az;
            const u = (z - z0) * ax - (x - x0) * az;
            return { ...c, at: [u, y, s], material: matrices[i * 16 + 11] };
        });

    it('are the street’s jointed people, aboard so they go with it, and inside it', () => {
        expect(PASSENGERS.length).toBeGreaterThan(10);
        PASSENGERS.forEach((p, i) => expect(figures[i].parts).toHaveLength(posedFigure(p).parts.length));
        for (const c of cubes) {
            expect(c.material).toBe(c.part.material + ABOARD);
            expect(Math.abs(c.at[2] - RAIL.s)).toBeLessThan(TRAIN.half - 0.75);
            expect(c.at[1]).toBeGreaterThan(TRAIN_FLOOR);
            expect(c.at[1]).toBeLessThan(TRAIN_FLOOR + TRAIN.high);
        }
        const vertex = readFileSync('src/lib/engine/shaders/wgsl/town.vertex.wgsl', 'utf8');
        expect(vertex).toContain(`kind > ${ABOARD - 0.5}`);
        expect(vertex).toContain(`input.world2.w > ${FOLK - 0.5}`);
        // and the fragment is told what it is made of with that taken off
        expect(vertex).toContain('out.vKind = kind;');
        expect(vertex).toContain('let train = aboard ||');
        // a bent leg leans out of the upright, so it turns with the line too
        expect(vertex).toContain('turnedBy(axes[1], heading)');
    });

    it('sit on the benches, thighs on the seat and not through it', () => {
        const seat = TRAIN_DECK + FINE;
        PASSENGERS.forEach((p, who) => {
            if (p.pose !== 'sit') return;
            const thighs = cubes.filter((c) => c.who === who && c.part.joint === J.hipL);
            const low = Math.min(...thighs.map((c) => c.at[1] - c.part.size[1] / 2));
            expect(low).toBeGreaterThan(seat - 0.25);
            expect(low).toBeLessThan(seat + 0.25);
            // and their feet flat on the floor
            const mine = cubes.filter((c) => c.who === who);
            const sole = Math.min(...mine.map((c) => c.at[1] - c.part.size[1] / 2));
            expect(Math.abs(sole - TRAIN_DECK)).toBeLessThan(0.15);
        });
    });

    it('leave your window clear, and your way to the door', () => {
        const inWindow = cubes.filter((c) => yourBay(c.at[0], c.at[2]) && c.at[2] < RAIL.s - 1);
        expect(inWindow).toEqual([]);
        const inWay = cubes.filter((c) => c.at[0] > YOUR_DOOR - 2 && c.at[0] < SEAT_U + 1 && c.at[2] < CARRIAGE[2] + 1.5);
        expect(inWay).toEqual([]);
        expect(Math.min(...cubes.map((c) => c.at[1]))).toBeLessThan(TRAIN_DECK + 0.5);
    });
});

/** How far from the line toward the city a point beside its curve is, as it was laid straight. */
const fromLine = (at: readonly number[]) => {
    let [u, d] = [at[0], 0];
    for (let i = 0; i < 12; i++) {
        const { off, heading } = bendAt(u);
        d = (at[2] - RAIL.s - off) / Math.cos(heading);
        u = at[0] + d * Math.sin(heading);
    }
    return -d;
};

describe('the cars in the town on the way in', () => {
    const cars = townCars();

    it('keep to their roads beside the line, both ways, and move', () => {
        expect(cars.length).toBe(ROADS.from.length * 2 * ROADS.cars);
        const [x, , z] = streetPoint(0, 0, 0);
        const [ax, , az] = STREET_FRAME.z;
        for (const car of cars.slice(0, 12)) {
            for (const t of [0, 7]) {
                const { at } = moverAt(car, t);
                const s = (at[0] - x) * ax + (at[2] - z) * az;
                const u = (at[2] - z) * ax - (at[0] - x) * az;
                const off = fromLine([u, 0, s]);
                expect(ROADS.from.some((road) => Math.abs(off - road) < ROADS.lane + 1)).toBe(true);
            }
            const [a, b] = [moverAt(car, 0).at, moverAt(car, 1).at];
            expect(Math.hypot(a[0] - b[0], a[2] - b[2])).toBeGreaterThan(5);
        }
        expect(moverMatrices(cars, 3)).toHaveLength(cars.length * cars[0].parts.length * 16);
    });

    integration('meet no house, pole or lamp on the road', () => {
        const inRoad = approachBlocks().filter((b) => {
            const off = fromLine(b.at);
            return ROADS.from.some((road) => Math.abs(off - road) < ROADS.lane + 1) && b.at[1] > FLOOR + 0.5 && b.at[1] < FLOOR + 2.5 && b.material !== Material.Asphalt;
        });
        expect(inRoad).toEqual([]);
    });
});
