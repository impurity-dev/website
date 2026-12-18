import { describe, expect, it } from 'vitest';
import { HEX, HexRipples, LEVELS, cellAt, hexCentre, viewCells, waveHeight } from './ripples';

const VIEW = { col0: 0, cols: 40, row0: 0, rows: 20 };

/** Run a field for `seconds`, and say what lit up at the end of it. */
const run = (seed: number, seconds: number) => {
    const field = new HexRipples({ seed });
    for (let t = 0; t <= seconds; t += 0.1) field.update(t, VIEW);
    return field.lit(seconds);
};

describe('HexRipples', () => {
    it('flickers a cell on at the start, with full light on it', () => {
        const field = new HexRipples({ seed: 1 });
        field.update(0, VIEW);
        const lit = field.lit(0);
        expect(lit.length).toBeGreaterThan(0);
        expect(Math.max(...lit.map((c) => c.glow))).toBeGreaterThan(0.9);
    });

    it('spreads: the ring is wider a moment later than at the first flicker', () => {
        const field = new HexRipples({ seed: 2 });
        field.update(0, VIEW);
        const first = field.lit(0);
        const later = field.lit(1);
        expect(later.length).toBeGreaterThan(first.length);
    });

    it('fades out: one ripple leaves nothing lit once its life is over', () => {
        const field = new HexRipples({ seed: 3 });
        field.update(0, VIEW);
        expect(field.lit(2.5)).toEqual([]);
    });

    it('is repeatable for one seed, and different for another', () => {
        expect(run(7, 9)).toEqual(run(7, 9));
        expect(run(7, 9)).not.toEqual(run(8, 9));
    });

    it('keeps every light between 0 and 1, and eases out rather than cutting off', () => {
        const field = new HexRipples({ seed: 4 });
        const seen: number[] = [];
        for (let t = 0; t <= 12; t += 0.05) {
            field.update(t, VIEW);
            seen.push(...field.lit(t).map((c) => c.glow));
        }
        expect(seen.length).toBeGreaterThan(0);
        expect(Math.max(...seen)).toBeLessThanOrEqual(1);
        expect(Math.min(...seen)).toBeGreaterThan(0);
        // a lone ripple a moment before its end is already faint
        const lone = new HexRipples({ seed: 9 });
        lone.update(0, VIEW);
        const last = lone.lit(2.3);
        expect(Math.max(0, ...last.map((c) => c.glow))).toBeLessThan(0.05);
    });

    it('starts ripples inside the view', () => {
        const view = { col0: 10, cols: 3, row0: 5, rows: 3 };
        const field = new HexRipples({ seed: 5 });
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
        const field = new HexRipples({ seed: 1 });
        field.touch(0, { col: 6, row: 4 });
        const lit = field.lit(0);
        // each cell leads or lags its ring a little, so the brightest cell may be a neighbour's
        expect(lit.length).toBeGreaterThan(0);
        const near = lit.filter((c) => Math.abs(c.col - 6) <= 1 && Math.abs(c.row - 4) <= 2);
        expect(near.length).toBeGreaterThan(0);
        expect(Math.max(...near.map((c) => c.glow))).toBe(Math.max(...lit.map((c) => c.glow)));
    });

    it('moves in steps: heights come in a few set levels, up past flat to a dip and level again', () => {
        const field = new HexRipples({ seed: 1 });
        field.touch(0, { col: 40, row: 20 });
        let dipped = false;
        for (const t of [0.3, 0.8, 1.5, 2.2]) {
            for (const cell of field.lit(t)) {
                // thirds of the rise, times a strength that fades in quarters
                const step = cell.height * 3 * LEVELS;
                expect(Math.abs(step - Math.round(step))).toBeLessThan(1e-9);
                expect(Math.abs(cell.height)).toBeLessThanOrEqual(1);
                if (cell.height < 0) dipped = true;
            }
        }
        // behind the crest the cells go down past flat, then the field is level again
        expect(dipped).toBe(true);
        expect(waveHeight(0)).toBe(1);
        expect(waveHeight(-5)).toBeLessThan(0);
        expect(waveHeight(-10)).toBe(0);
        expect(waveHeight(5)).toBe(0);
    });

    it('lets clicks add several ripples, but not without end', () => {
        const field = new HexRipples({ seed: 1 });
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

    describe('colour and force', () => {
        it('tints a flicker from the given colours, and leaves it bare with none', () => {
            const tinted = new HexRipples({ seed: 3, colours: ['#ff0000', '#00ff00'] });
            tinted.update(0, VIEW);
            const lit = tinted.lit(0.3);
            expect(lit.length).toBeGreaterThan(0);
            expect(lit.every((c) => c.tint === '#ff0000' || c.tint === '#00ff00')).toBe(true);
            const bare = new HexRipples({ seed: 3 });
            bare.update(0, VIEW);
            expect(bare.lit(0.3).every((c) => c.tint === undefined)).toBe(true);
        });

        it('spreads a hard touch faster and further than a soft one', () => {
            const reach = (force: number) => {
                const field = new HexRipples({ seed: 1 });
                field.touch(0, { col: 40, row: 20 }, { tint: '#123456', force });
                return Math.max(...field.lit(0.5).map((c) => Math.abs(c.col - 40)));
            };
            expect(reach(2.4)).toBeGreaterThan(reach(1));
            const field = new HexRipples({ seed: 1 });
            field.touch(0, { col: 40, row: 20 }, { tint: '#123456', force: 2 });
            expect(field.lit(0.2)[0].tint).toBe('#123456');
        });

        it('splits an rgb ripple into red, green and blue bands', () => {
            const field = new HexRipples({ seed: 1 });
            field.touch(0, { col: 40, row: 20 }, { rgb: true });
            const lit = field.lit(0.6).filter((c) => c.rgb);
            expect(lit.length).toBeGreaterThan(0);
            const reds = lit.filter((c) => c.rgb![0] > c.rgb![2]);
            const blues = lit.filter((c) => c.rgb![2] > c.rgb![0]);
            expect(reds.length).toBeGreaterThan(0);
            expect(blues.length).toBeGreaterThan(0);
            const mean = (cells: typeof lit) => cells.reduce((sum, c) => sum + Math.abs(c.col - 40) + Math.abs(c.row - 20), 0) / cells.length;
            // red runs ahead of blue
            expect(mean(reds)).toBeGreaterThan(mean(blues));
        });

        it('lets a touch rise higher without changing its glow', () => {
            const lit = (rise: number) => {
                const field = new HexRipples({ seed: 1 });
                field.touch(0, { col: 40, row: 20 }, { rise });
                return field.lit(0.3);
            };
            expect(lit(4).every((c) => c.rise === 4)).toBe(true);
            expect(lit(4).map((c) => c.glow)).toEqual(lit(1).map((c) => c.glow));
        });

        it('fades its colour smoothly to nothing before it stops', () => {
            const field = new HexRipples({ seed: 1 });
            field.touch(0, { col: 40, row: 20 });
            const brightest = (t: number) => Math.max(0, ...field.lit(t).map((c) => c.glow));
            const early = brightest(0.3);
            const late = brightest(2.2);
            const last = brightest(2.39);
            // bright at first, then dimmer and dimmer, and nearly nothing in the last moment, not a
            // cut from a visible colour
            expect(early).toBeGreaterThan(late);
            expect(late).toBeGreaterThan(last);
            expect(last).toBeLessThan(0.02);
            expect(field.lit(2.45)).toEqual([]);
        });
    });
});
