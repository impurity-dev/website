import { describe, expect, it } from 'vitest';
import { HEX, HexRipples, cellAt, hexCentre, viewCells } from './ripples';

const VIEW = { col0: 0, cols: 40, row0: 0, rows: 20 };

/** Run a field for `seconds`, and say what lit up at the end of it. */
const run = (seed: number, seconds: number) => {
	const field = new HexRipples(seed);
	for (let t = 0; t <= seconds; t += 0.1) field.update(t, VIEW);
	return field.lit(seconds);
};

describe('HexRipples', () => {
	it('flickers a cell on at the start, with full light on it', () => {
		const field = new HexRipples(1);
		field.update(0, VIEW);
		const lit = field.lit(0);
		expect(lit.length).toBeGreaterThan(0);
		expect(Math.max(...lit.map((c) => c.glow))).toBeGreaterThan(0.9);
	});

	it('spreads: the ring is wider a moment later than at the first flicker', () => {
		const field = new HexRipples(2);
		field.update(0, VIEW);
		const first = field.lit(0);
		const later = field.lit(1);
		expect(later.length).toBeGreaterThan(first.length);
	});

	it('fades out: one ripple leaves nothing lit once its life is over', () => {
		const field = new HexRipples(3);
		field.update(0, VIEW);
		expect(field.lit(2.5)).toEqual([]);
	});

	it('is repeatable for one seed, and different for another', () => {
		expect(run(7, 9)).toEqual(run(7, 9));
		expect(run(7, 9)).not.toEqual(run(8, 9));
	});

	it('keeps every light between 0 and 1, and eases out rather than cutting off', () => {
		const field = new HexRipples(4);
		const seen: number[] = [];
		for (let t = 0; t <= 12; t += 0.05) {
			field.update(t, VIEW);
			seen.push(...field.lit(t).map((c) => c.glow));
		}
		expect(seen.length).toBeGreaterThan(0);
		expect(Math.max(...seen)).toBeLessThanOrEqual(1);
		expect(Math.min(...seen)).toBeGreaterThan(0);
		// a lone ripple a moment before its end is already faint
		const lone = new HexRipples(9);
		lone.update(0, VIEW);
		const last = lone.lit(2.3);
		expect(Math.max(0, ...last.map((c) => c.glow))).toBeLessThan(0.05);
	});

	it('starts ripples inside the view', () => {
		const view = { col0: 10, cols: 3, row0: 5, rows: 3 };
		const field = new HexRipples(5);
		field.update(0, view);
		const centre = field.lit(0).reduce((a, b) => (b.glow > a.glow ? b : a));
		expect(centre.col).toBeGreaterThanOrEqual(10);
		expect(centre.col).toBeLessThan(13);
		expect(centre.row).toBeGreaterThanOrEqual(5);
		expect(centre.row).toBeLessThan(8);
	});
});

describe('clicking the field', () => {
	it('finds the cell under a point, for either column parity', () => {
		for (const cell of [
			{ col: 0, row: 0 },
			{ col: 3, row: 5 },
			{ col: 8, row: 2 }
		]) {
			const { x, y } = hexCentre(cell);
			expect(cellAt(x + 2, y - 3)).toEqual(cell);
		}
	});

	it('starts a ripple where it was touched, even before the page has flickered', () => {
		const field = new HexRipples(1);
		field.touch(0, { col: 6, row: 4 });
		const centre = field.lit(0).reduce((a, b) => (b.glow > a.glow ? b : a));
		expect(centre).toMatchObject({ col: 6, row: 4 });
	});

	it('lets clicks add several ripples, but not without end', () => {
		const field = new HexRipples(1);
		for (let i = 0; i < 50; i++) field.touch(0, { col: i, row: 3 });
		const cols = new Set(field.lit(0).map((c) => c.col));
		expect(cols.size).toBeGreaterThan(5);
		expect(Math.max(...cols)).toBeLessThan(40);
	});
});

describe('the honeycomb', () => {
	it('puts neighbours one step apart, the odd column half a hex lower', () => {
		const a = hexCentre({ col: 0, row: 0 });
		const b = hexCentre({ col: 1, row: 0 });
		expect(b.x - a.x).toBe(HEX.stepX);
		expect(b.y - a.y).toBeCloseTo(HEX.height / 2);
	});

	it('shows the cells under a scrolled page', () => {
		const top = viewCells(0, 0, 800, 600);
		const scrolled = viewCells(0, -3000, 800, 600);
		expect(scrolled.row0).toBeGreaterThan(top.row0);
		expect(scrolled.cols).toBeGreaterThanOrEqual(Math.ceil(800 / HEX.stepX));
	});
});
