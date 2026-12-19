import { describe, expect, it } from 'vitest';
import { paintCells, type PaintCell } from './draw';

/** A canvas that only remembers what was filled and stroked, and the alpha it was at. */
const canvas = () => {
    const filled: { style: unknown; alpha: number }[] = [];
    let alpha = 1;
    const ctx = {
        lineWidth: 0,
        fillStyle: '',
        strokeStyle: '',
        get globalAlpha() {
            return alpha;
        },
        set globalAlpha(v: number) {
            alpha = v;
        },
        beginPath: () => {},
        moveTo: () => {},
        lineTo: () => {},
        closePath: () => {},
        stroke: () => {},
        fill() {
            filled.push({ style: this.fillStyle, alpha });
        }
    };
    return { ctx: ctx as unknown as CanvasRenderingContext2D, filled };
};
const cell = (over: Partial<PaintCell> = {}): PaintCell => ({ x: 10, y: 10, glow: 1, lift: 4, colour: '#4af2a1', ...over });

describe('paintCells', () => {
    it('casts a shadow for a raised cell first, then fills its face in its colour', () => {
        const { ctx, filled } = canvas();
        paintCells(ctx, [cell()]);

        expect(filled[0].style).toBe('#000000');
        expect(filled[1].style).toBe('#4af2a1');
    });

    it('casts no shadow for a cell that is not raised', () => {
        const { ctx, filled } = canvas();
        paintCells(ctx, [cell({ lift: 0 })]);

        expect(filled).toHaveLength(1);
    });

    it('dims all of it with the fade, and never lights past full', () => {
        const bright = canvas();
        paintCells(bright.ctx, [cell()], 50, 1);
        const faded = canvas();
        paintCells(faded.ctx, [cell()], 1, 0.5);

        expect(bright.filled[1].alpha).toBeLessThanOrEqual(1);
        expect(faded.filled[1].alpha).toBeLessThan(bright.filled[1].alpha);
    });
});
