import { BrowserService } from '#lib/core/runtime/browser-service';
import { describe, expect, it, vi } from 'vitest';
import { VoxelWipe, wipeThresholds } from './wipe';

describe('wipeThresholds', () => {
    const cols = 21;
    const rows = 11;
    const t = wipeThresholds(cols, rows);

    it('assigns every tile a threshold in [0, 1)', () => {
        expect(t).toHaveLength(cols * rows);
        for (const v of t) {
            expect(v).toBeGreaterThanOrEqual(0);
            expect(v).toBeLessThan(1);
        }
    });

    it('floods outward: the centre switches on before the corners', () => {
        const centre = t[5 * cols + 10];
        const corners = [t[0], t[cols - 1], t[(rows - 1) * cols], t[rows * cols - 1]];
        for (const c of corners) expect(centre).toBeLessThan(c);
    });

    it('is deterministic', () => {
        expect(wipeThresholds(cols, rows)).toEqual(t);
    });
});

describe('VoxelWipe', () => {
    const fakeCanvas = () => {
        const ctx = { clearRect: vi.fn(), fillRect: vi.fn(), fillStyle: '' };
        const canvas = {
            clientWidth: 300,
            clientHeight: 150,
            width: 0,
            height: 0,
            getContext: () => ctx
        };
        return { canvas: canvas as unknown as HTMLCanvasElement, ctx };
    };

    it('paints more tiles the higher the cover', () => {
        const { canvas, ctx } = fakeCanvas();
        const wipe = new VoxelWipe({ canvas, browser: new BrowserService() });

        wipe.draw(0.3, [1, 0, 0]);
        const few = ctx.fillRect.mock.calls.length;
        ctx.fillRect.mockClear();
        wipe.draw(1, [1, 0, 0]);

        expect(few).toBeGreaterThan(0);
        expect(ctx.fillRect.mock.calls.length).toBeGreaterThan(few);
    });

    it('clears once when the cover drops to zero, then does nothing', () => {
        const { canvas, ctx } = fakeCanvas();
        const wipe = new VoxelWipe({ canvas, browser: new BrowserService() });
        wipe.draw(0.5, [0, 1, 0]);
        ctx.clearRect.mockClear();

        wipe.draw(0, [0, 1, 0]);
        wipe.draw(0, [0, 1, 0]);

        expect(ctx.clearRect).toHaveBeenCalledOnce();
    });
});
