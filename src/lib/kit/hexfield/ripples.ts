import { rng } from '#lib/engine/shared/rng';

/** The honeycomb the CSS background draws: flat-topped hexes, `radius` from centre to corner. */
export const HEX = { radius: 16, stepX: 24, height: 16 * Math.sqrt(3) } as const;

/** Cells a ripple travels each second. */
const SPEED = 11;
/** Seconds a ripple lasts. */
const LIFE = 2.4;
/** The wait between one flicker and the next, in seconds. */
const GAP = { min: 1.4, max: 3.6 } as const;
/** No more rings of their own at once than this, so the page stays calm. */
const MAX_LIVE = 4;
/** A click may add more, up to this many in all. */
const MAX_TOUCHED = 10;
/** A hard ripple (a click on a card) may take the page up to this many. */
const MAX_HARD = 28;

/**
 * A fixed lead or lag for a cell, in rings or rows (up to `spread` either way), so cells do not move
 * in lockstep: a wave front is ragged and the hexes rise one by one.
 */
export const cellLag = (col: number, row: number, spread: number) => (((((col * 73856093) ^ (row * 19349663)) >>> 0) % 1000) / 500 - 1) * spread;

/** A wave's strength fades in this many steps, not smoothly. */
export const LEVELS = 4;

/**
 * A ripple by whole rings from its crest (0; positive is ahead of it, negative behind), as the
 * height a cell is lifted to, in thirds of its full rise: up to the crest, back down past flat to a
 * dip, and level again, like the surface of water after a drop. The cards' wave uses it too.
 */
const HEIGHTS: Record<number, number> = {
    1: 1 / 3,
    0: 1,
    [-1]: 2 / 3,
    [-2]: 1 / 3,
    [-4]: -1 / 3,
    [-5]: -2 / 3,
    [-6]: -1 / 3
};
export const waveHeight = (rings: number) => HEIGHTS[rings] ?? 0;
/** How much light a cell dipped below flat keeps, per unit of dip: enough to be seen moving. */
const DIP_LIGHT = 0.35;
/** How far, in cells, a cell may lead or lag its ring. */
const LAG = 0.7;

/** A cell by column and row; odd columns sit half a hex lower, as in the CSS tile. */
export type Cell = { col: number; row: number };
/** `tint` is the colour of the strongest ripple on the cell, when it has one; `force` its violence. */
export type Lit = Cell & {
    glow: number;
    /** Height the cell is lifted to, -1 to 1 times its full rise (negative: dipped below flat). */
    height: number;
    force: number;
    /** How high the cell rises, as a multiple of the usual. */
    rise: number;
    tint?: string;
    /** Red, green and blue light on the cell, 0 to 1 each, where an `rgb` ripple has passed. */
    rgb?: [number, number, number];
};
/** The window of cells in view. */
export type View = { col0: number; cols: number; row0: number; rows: number };

type Pulse = {
    q: number;
    r: number;
    at: number;
    tint?: string;
    force: number;
    rise: number;
    rgb?: boolean;
};
/** How a ripple is set off: its colour, and how hard (1 is a flicker, more spreads faster and wider). */
/** `rgb`: the ring is split into a red, a green and a blue band, as light through a prism. */
export type Touch = { tint?: string; force?: number; rise?: number; rgb?: boolean };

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

export type HexRipplesProps = {
    seed: number;
    colours?: readonly string[];
};

/**
 * Cells flicker on at random, and a ring of light spreads out from each and fades. Pure and
 * seeded: the same seed and the same times give the same light.
 */
export class HexRipples {
    private readonly random: () => number;
    private pulses: Pulse[] = [];
    private nextAt = 0;

    /** `colours`: what the flickers of their own pick from, one each, at random; none keeps them untinted. */
    private readonly colours: readonly string[];

    constructor(props: HexRipplesProps) {
        const { seed, colours = [] } = props;
        this.colours = colours;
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
        this.pulses.push({
            q,
            r,
            at: now,
            force: 1,
            rise: 1,
            tint: this.colours.length ? this.colours[Math.floor(this.random() * this.colours.length)] : undefined
        });
    }

    /**
     * The visitor touched a cell: a ripple starts there, unless the page is already full of them. A
     * hard one (`force` above 1) may go past the usual cap, up to a larger one.
     */
    touch(now: number, cell: Cell, { tint, force = 1, rise = 1, rgb }: Touch = {}) {
        if (this.pulses.length >= (force > 1 ? MAX_HARD : MAX_TOUCHED)) return;
        const { q, r } = toAxial(cell);
        this.pulses.push({ q, r, at: now, tint, force, rise, rgb });
    }

    /** Every cell with light on it right now, 0 to 1. */
    lit(now: number): Lit[] {
        const glows = new Map<number, Lit>();
        for (const { q, r, at, tint, force, rise, rgb } of this.pulses) {
            const age = now - at;
            if (age < 0 || age >= LIFE) continue;
            // the ring jumps a whole cell at a time, so it climbs out in steps and not in a smooth slide
            const ring = Math.floor(age * SPEED * force);
            // the movement fades in steps, never cut while it still shows; the colour fades smoothly to
            // nothing by the time the ripple ends, so it is gone before it stops
            const smooth = (1 - age / LIFE) ** (2.6 / force);
            const amp = Math.ceil(smooth * LEVELS) / LEVELS;
            if (amp <= 0) continue;
            // an rgb ripple: red runs a ring ahead, blue a ring behind, green between
            const bands = rgb ? [1, 0, -1] : [0];
            const reach = ring + 2 + (rgb ? 1 : 0);
            const visit = (cell: Cell, dist: number) => {
                const key = (cell.col + 4096) * 8192 + cell.row + 4096;
                bands.forEach((shift, channel) => {
                    // whole rings from this band's crest, each cell a little ahead or behind its neighbours
                    const rings = Math.round(dist + cellLag(cell.col, cell.row, LAG) - (ring + shift));
                    const level = waveHeight(rings);
                    const height = level * amp;
                    if (!height) return;
                    let seen = glows.get(key);
                    if (!seen) {
                        seen = { ...cell, glow: 0, height: 0, force, rise };
                        glows.set(key, seen);
                    }
                    seen.force = Math.max(seen.force, force);
                    seen.rise = Math.max(seen.rise, rise);
                    if (Math.abs(height) > Math.abs(seen.height)) seen.height = height;
                    const light = (level > 0 ? level : -level * DIP_LIGHT) * smooth;
                    if (rgb) {
                        seen.rgb ??= [0, 0, 0];
                        seen.rgb[channel] = Math.min(1, Math.max(seen.rgb[channel], light));
                        seen.glow = Math.min(1, Math.max(seen.glow, light));
                    } else {
                        if (tint) seen.tint = tint;
                        seen.glow = Math.min(1, seen.glow + light);
                    }
                });
            };
            for (let dq = -reach; dq <= reach; dq++) {
                for (let dr = Math.max(-reach, -dq - reach); dr <= Math.min(reach, -dq + reach); dr++) {
                    visit(toCell(q + dq, r + dr), distance(dq, dr));
                }
            }
        }
        return [...glows.values()];
    }
}
