import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DissolvePlan } from './dissolve';
import { DissolvePainter, stillLit } from './dissolve-painter';

beforeEach(() => {
    vi.stubGlobal(
        'Path2D',
        class {
            moveTo = vi.fn();
            lineTo = vi.fn();
            closePath = vi.fn();
        }
    );
});

const ctx = () => {
    const calls = { fill: 0, stroke: 0, strokeRect: 0, transforms: 0 };
    const c = {
        setTransform: vi.fn(() => void calls.transforms++),
        fill: vi.fn(() => void calls.fill++),
        stroke: vi.fn(() => void calls.stroke++),
        strokeRect: vi.fn(() => void calls.strokeRect++),
        fillStyle: '',
        strokeStyle: '',
        lineWidth: 0
    };
    return { c: c as unknown as CanvasRenderingContext2D, calls };
};
const plan = (shards: DissolvePlan['shards']): DissolvePlan =>
    ({ wave: { box: { left: 100, top: 100, width: 200, height: 100, right: 300, bottom: 200 }, rgb: '255 0 0' }, shards }) as never;
const shard = (delay: number, seed = 0.1) => ({ x: 10, y: 20, delay, rgb: '255 40 60', seed });

describe('stillLit', () => {
    it('is the same for the same cell and step, and lit at the start of a flicker', () => {
        expect(stillLit(0.3, 0.4)).toBe(stillLit(0.3, 0.4));
        expect(Array.from({ length: 50 }, (_, i) => stillLit(i / 50, 0)).every(Boolean)).toBe(true);
    });

    it('is out by the end of a flicker, whatever the cell', () => {
        expect(Array.from({ length: 50 }, (_, i) => stillLit(i / 50, 0.999)).filter(Boolean).length).toBeLessThan(5);
    });
});

describe('DissolvePainter', () => {
    it('draws nothing for a cell that has not begun or is over, and the wave not yet out', () => {
        const { c, calls } = ctx();
        new DissolvePainter({ plan: plan([shard(5), shard(-5)]) }).paint(c, 1, 0);

        expect(calls.fill + calls.stroke + calls.strokeRect).toBe(0);
    });

    it('echoes the wave out from the card, fainter each time, and reaches no further than it should', () => {
        const { c, calls } = ctx();
        const painter = new DissolvePainter({ plan: plan([]) });
        painter.paint(c, 2, 0.3);
        expect(calls.strokeRect).toBeGreaterThan(1);
        const far = ctx();
        painter.paint(far.c, 2, 60);

        expect(far.calls.strokeRect).toBe(0);
    });

    it('covers the card with a dark cell edged in its colour, then fizzles it', () => {
        const painter = new DissolvePainter({ plan: plan([shard(0)]) });
        const start = ctx();
        painter.paint(start.c, 1, 0.35 * 0.1);
        expect(start.calls.fill).toBe(1);
        expect(start.calls.stroke).toBe(1);
        let lit = 0;
        for (let t = 0.1; t < 0.35; t += 0.01) {
            const frame = ctx();
            painter.paint(frame.c, 1, t);
            lit += frame.calls.fill;
        }

        expect(lit).toBeGreaterThan(0);
    });

    it('places each cell where it is on the screen, scaled by the pixel ratio', () => {
        const { c } = ctx();
        new DissolvePainter({ plan: plan([shard(0)]) }).paint(c, 2, 0.05);

        expect(c.setTransform).toHaveBeenLastCalledWith(2, 0, 0, 2, 20, 40);
    });
});
