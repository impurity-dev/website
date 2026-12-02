import { describe, expect, it } from 'vitest';
import { CELL, Kind, packCells, snap, spire, tendril } from './lattice';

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

	it('packs uniform cells whose structure and place ride in the spare row', () => {
		const cells = tendril({ from: [0, 0, 0], to: [30, 0, 0], seed: 0.25 });
		const { matrices, count } = packCells(cells);
		expect(count).toBe(cells.length);
		const sizes = new Set<number>();
		for (let i = 0; i < count; i++) {
			const o = i * 16;
			expect(matrices[o + 7]).toBeCloseTo(0.25);
			expect(matrices[o + 3]).toBeCloseTo(cells[i].along);
			expect([matrices[o], matrices[o + 5], matrices[o + 10]].every((s) => s === matrices[o])).toBe(
				true
			);
			sizes.add(matrices[o]);
		}
		expect(sizes.size).toBe(1);
	});
});
