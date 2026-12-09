import { rng } from '$lib/engine/shared/rng';

/** The honeycomb the CSS background draws: flat-topped hexes, `radius` from centre to corner. */
export const HEX = { radius: 16, stepX: 24, height: 16 * Math.sqrt(3) } as const;

/** Cells a ripple travels each second. */
const SPEED = 11;
/** Seconds a ripple lasts. */
const LIFE = 2.4;
/** How thick the lit ring is, in cells. */
const WIDTH = 1.2;
/** Light below this is dropped, and the rest is eased down by it. */
const FLOOR = 0.04;
/** The wait between one flicker and the next, in seconds. */
const GAP = { min: 1.4, max: 3.6 } as const;
/** No more rings of their own at once than this, so the page stays calm. */
const MAX_LIVE = 4;
/** A click may add more, up to this many in all. */
const MAX_TOUCHED = 10;

/** A cell by column and row; odd columns sit half a hex lower, as in the CSS tile. */
export type Cell = { col: number; row: number };
export type Lit = Cell & { glow: number };
/** The window of cells in view. */
export type View = { col0: number; cols: number; row0: number; rows: number };

type Pulse = { q: number; r: number; at: number };

/** Where a cell's centre is, in the background's own pixels. */
export const hexCentre = ({ col, row }: Cell) => ({
	x: HEX.radius + HEX.stepX * col,
	y: HEX.height / 2 + HEX.height * row + (col & 1 ? HEX.height / 2 : 0)
});

/** The cell whose centre is nearest a point in the background's own pixels. */
export const cellAt = (x: number, y: number): Cell => {
	const guess = Math.round((x - HEX.radius) / HEX.stepX);
	let best: Cell = { col: Math.max(0, guess), row: 0 };
	let bestGap = Infinity;
	for (let col = Math.max(0, guess - 1); col <= guess + 1; col++) {
		const row0 = Math.round((y - HEX.height / 2 - (col & 1 ? HEX.height / 2 : 0)) / HEX.height);
		for (let row = Math.max(0, row0 - 1); row <= row0 + 1; row++) {
			const c = hexCentre({ col, row });
			const gap = (c.x - x) ** 2 + (c.y - y) ** 2;
			if (gap < bestGap) [best, bestGap] = [{ col, row }, gap];
		}
	}
	return best;
};

/** The cells showing inside a box of `width` x `height`, whose top-left is at (`left`, `top`) on screen. */
export const viewCells = (left: number, top: number, width: number, height: number): View => {
	const col0 = Math.max(0, Math.floor((-left - HEX.radius) / HEX.stepX));
	const row0 = Math.max(0, Math.floor((-top - HEX.height) / HEX.height));
	return {
		col0,
		cols: Math.ceil((width + HEX.radius * 2) / HEX.stepX) + 1,
		row0,
		rows: Math.ceil((height + HEX.height * 2) / HEX.height) + 1
	};
};

const toAxial = ({ col, row }: Cell) => ({ q: col, r: row - (col - (col & 1)) / 2 });
const toCell = (q: number, r: number): Cell => ({ col: q, row: r + (q - (q & 1)) / 2 });
const distance = (dq: number, dr: number) => (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;

/**
 * Cells flicker on at random, and a ring of light spreads out from each and fades. Pure and
 * seeded: the same seed and the same times give the same light.
 */
export class HexRipples {
	private readonly random: () => number;
	private pulses: Pulse[] = [];
	private nextAt = 0;

	constructor(seed: number) {
		this.random = rng(seed);
	}

	/** Retire spent ripples and, when it is time, flicker a new one on somewhere in view. */
	update(now: number, view: View) {
		this.pulses = this.pulses.filter((p) => now - p.at < LIFE);
		if (now < this.nextAt) return;
		this.nextAt = now + GAP.min + this.random() * (GAP.max - GAP.min);
		if (this.pulses.length >= MAX_LIVE) return;
		const { q, r } = toAxial({
			col: view.col0 + Math.floor(this.random() * view.cols),
			row: view.row0 + Math.floor(this.random() * view.rows)
		});
		this.pulses.push({ q, r, at: now });
	}

	/** The visitor clicked a cell: a ripple starts there, unless the page is already full of them. */
	touch(now: number, cell: Cell) {
		if (this.pulses.length >= MAX_TOUCHED) return;
		const { q, r } = toAxial(cell);
		this.pulses.push({ q, r, at: now });
	}

	/** Every cell with light on it right now, 0 to 1. */
	lit(now: number): Lit[] {
		const glows = new Map<number, Lit>();
		for (const { q, r, at } of this.pulses) {
			const age = now - at;
			if (age < 0 || age >= LIFE) continue;
			const ring = age * SPEED;
			const fade = (1 - age / LIFE) ** 2.6;
			const reach = Math.ceil(ring + WIDTH * 3);
			for (let dq = -reach; dq <= reach; dq++) {
				for (let dr = Math.max(-reach, -dq - reach); dr <= Math.min(reach, -dq + reach); dr++) {
					const off = distance(dq, dr) - ring;
					if (Math.abs(off) > WIDTH * 3) continue;
					// the floor is taken off, not cut at, so a cell eases to nothing instead of vanishing
					const glow = (Math.exp(-(off * off) / (2 * WIDTH * WIDTH)) * fade - FLOOR) / (1 - FLOOR);
					if (glow <= 0) continue;
					const cell = toCell(q + dq, r + dr);
					const key = (cell.col + 4096) * 8192 + cell.row + 4096;
					const seen = glows.get(key);
					if (seen) seen.glow = Math.min(1, seen.glow + glow);
					else glows.set(key, { ...cell, glow: Math.min(1, glow) });
				}
			}
		}
		return [...glows.values()];
	}
}
