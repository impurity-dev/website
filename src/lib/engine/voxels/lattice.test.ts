import { describe, expect, it } from 'vitest';
import { CELL, EYE, eye, Kind, packCells, snap, spire, tendril, type TendrilShape } from './lattice';

const slots = (cells: { at: number[] }[]) => cells.map((c) => c.at.join(','));

describe('the lattice', () => {
    it('puts every cell on a slot of the sea’s grid, one cell to a slot', () => {
        const cells = [
            ...spire({ x: 10, z: -7, height: 120, radius: 18, lean: [9, 5], seed: 0.3 }),
            ...tendril({ from: [0, 50, 0], to: [60, 40, 30], sag: 10, thickness: 1, seed: 0.6 })
        ];
        for (const c of cells) for (const v of c.at) expect(v % CELL === 0).toBe(true);
        // within one structure, never two cells in a slot
        const one = spire({ x: 10, z: -7, height: 120, radius: 18, lean: [9, 5], seed: 0.3 });
        expect(new Set(slots(one)).size).toBe(one.length);
        expect(snap(4.4)).toBe(4.5);
    });

    it('makes a spire that narrows as it climbs but never closes', () => {
        const cells = spire({ x: 0, z: 0, height: 300, radius: 24, seed: 0.1 });
        const width = (level: number) => {
            const row = cells.filter((c) => c.at[1] === level * CELL);
            const xs = row.map((c) => c.at[0]);
            return Math.max(...xs) - Math.min(...xs);
        };
        expect(width(2)).toBeGreaterThan(width(60));
        expect(width(95)).toBeGreaterThan(0);
        expect(Math.max(...cells.map((c) => c.along))).toBe(1);
        expect(Math.min(...cells.map((c) => c.along))).toBe(0);
    });

    it('weaves ribs and leaves the wall open between them', () => {
        const cells = spire({ x: 0, z: 0, height: 150, radius: 24, ribs: 5, seed: 0.2 });
        expect(cells.some((c) => c.kind === Kind.Rib)).toBe(true);
        expect(cells.some((c) => c.kind === Kind.Body)).toBe(true);
    });

    it('runs a tendril from where it starts to where it ends, thinning', () => {
        const cells = tendril({ from: [0, 60, 0], to: [90, 60, 0], thickness: 2, seed: 0.5 });
        const near = cells.filter((c) => c.along < 0.2).length;
        const far = cells.filter((c) => c.along > 0.8).length;
        expect(near).toBeGreaterThan(far);
        expect(cells.every((c) => c.kind === Kind.Tendril)).toBe(true);
    });

    describe('a tendril with detail', () => {
        const base: TendrilShape = { from: [0, 60, 0], to: [90, 60, 0], thickness: 1, seed: 0.5 };
        const plain = tendril(base);
        const detailed = (detail: NonNullable<Parameters<typeof tendril>[0]['detail']>) => tendril({ ...base, detail });

        it('is unchanged when no detail is asked for', () => {
            expect(slots(tendril({ ...base, detail: {} }))).toEqual(slots(plain));
        });

        it('swells at the root and still thins to its tip', () => {
            const cells = detailed({ root: 3 });
            const width = (c: { at: number[]; along: number }[]) => new Set(c.map((x) => x.at[1])).size;
            const near = (c: typeof cells) => c.filter((x) => x.along < 0.1);
            expect(width(near(cells))).toBeGreaterThan(width(near(plain)));
            expect(cells.filter((c) => c.along > 0.8).length).toBe(plain.filter((c) => c.along > 0.8).length);
        });

        it('winds sinew round the root and lets go of it', () => {
            const cells = detailed({ sinew: 2 });
            expect(cells.length).toBeGreaterThan(plain.length);
            const extra = cells.filter((c) => !slots(plain).includes(c.at.join(',')));
            expect(extra.length).toBeGreaterThan(0);
            expect(extra.every((c) => c.along < 0.4)).toBe(true);
        });

        it('hangs barbs from the underside, shorter towards the tip', () => {
            const cells = detailed({ barbs: 8 });
            const lowest = (lo: number, hi: number) => Math.min(...cells.filter((c) => c.along >= lo && c.along < hi).map((c) => c.at[1]));
            const plainLowest = (lo: number, hi: number) => Math.min(...plain.filter((c) => c.along >= lo && c.along < hi).map((c) => c.at[1]));
            expect(lowest(0.1, 0.4)).toBeLessThan(plainLowest(0.1, 0.4));
            expect(cells.length).toBeGreaterThan(plain.length);
        });

        it('leaves pits in the skin, none in the core', () => {
            const cells = detailed({ pits: 3 });
            expect(cells.length).toBeLessThan(plain.length);
            // the line through the middle is whole
            expect(cells.filter((c) => c.at[1] === 60 && c.along < 0.5).length).toBeGreaterThan(0);
        });

        it('curls its tip down and back', () => {
            const hooked = detailed({ hook: true });
            const low = (c: typeof plain) => Math.min(...c.map((x) => x.at[1]));
            const reach = (c: typeof plain) => Math.max(...c.map((x) => x.at[0]));
            expect(low(hooked)).toBeLessThan(low(plain));
            expect(reach(hooked)).toBeLessThanOrEqual(reach(plain));
        });

        it('keeps one cell to a slot, on the grid, all of the one kind', () => {
            const all = detailed({ root: 3, sinew: 2, barbs: 8, pits: 3, hook: true });
            expect(new Set(slots(all)).size).toBe(all.length);
            for (const c of all) for (const v of c.at) expect(v % CELL === 0).toBe(true);
            expect(all.every((c) => c.kind === Kind.Tendril)).toBe(true);
        });
    });

    it('packs uniform cells whose structure and place ride in the spare row', () => {
        const cells = tendril({ from: [0, 0, 0], to: [30, 0, 0], seed: 0.25 });
        const { matrices, count } = packCells(cells);
        expect(count).toBe(cells.length);
        const sizes = new Set<number>();
        for (let i = 0; i < count; i++) {
            const o = i * 16;
            expect(matrices[o + 7]).toBeCloseTo(0.25);
            expect(matrices[o + 3]).toBeCloseTo(cells[i].along);
            expect([matrices[o], matrices[o + 5], matrices[o + 10]].every((s) => s === matrices[o])).toBe(true);
            sizes.add(matrices[o]);
        }
        expect(sizes.size).toBe(1);
    });

    describe('an eye', () => {
        const at: [number, number, number] = [30, 90, -45];
        const cells = eye({ at, toward: [1, 0] });

        it('is a ring of iris round a slit, on the grid, one cell to a slot', () => {
            expect(cells.every((c) => c.kind === Kind.Eye)).toBe(true);
            expect(new Set(slots(cells)).size).toBe(cells.length);
            for (const c of cells) for (const v of c.at) expect(v % CELL === 0).toBe(true);
            const slit = cells.filter((c) => c.along === 1);
            const iris = cells.filter((c) => c.along === 0);
            expect(slit.length).toBe(EYE.slit * 2 + 1);
            expect(iris.length).toBeGreaterThan(slit.length);
            // the slit is the middle line, the iris all round it
            expect(new Set(slit.map((c) => c.at[2])).size).toBe(1);
            expect(Math.min(...iris.map((c) => c.at[1]))).toBeLessThan(Math.min(...slit.map((c) => c.at[1])));
        });

        it('is flat to the way it looks', () => {
            for (const toward of [
                [1, 0],
                [0, 1],
                [-1, 0],
                [0, -1]
            ] as [number, number][]) {
                const flat = eye({ at, toward }).map((c) => (toward[0] ? c.at[0] : c.at[2]));
                expect(Math.max(...flat) - Math.min(...flat)).toBeLessThanOrEqual(CELL);
            }
        });

        it('carries the way it faces in its seed, a part of a turn that tells a direction', () => {
            const faced = (toward: [number, number]) => eye({ at, toward })[0].seed;
            expect(faced([1, 0])).not.toBeCloseTo(faced([0, 1]), 2);
            expect(faced([1, 0])).toBeCloseTo(faced([5, 0]), 5);
            for (const t of [
                [1, 0],
                [0, 1],
                [-1, 0],
                [0, -1]
            ] as [number, number][]) {
                expect(faced(t)).toBeGreaterThanOrEqual(0);
                expect(faced(t)).toBeLessThan(1);
            }
        });
    });
});
