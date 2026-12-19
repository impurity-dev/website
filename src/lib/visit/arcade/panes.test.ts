import { describe, expect, it } from 'vitest';
import { WORLD_FRAME } from '#lib/engine/voxels/town';
import { paneMatrices, PANES } from './panes';

describe('panes', () => {
    it('has each pane once, with an edge that gives it a size in each way it is drawn', () => {
        expect(new Set(PANES.map((p) => p.id)).size).toBe(PANES.length);
        for (const p of PANES) {
            expect(Math.hypot(...p.across), p.id).toBeGreaterThan(0);
            expect(Math.hypot(...p.up), p.id).toBeGreaterThan(0);
            expect(Math.hypot(...p.thick), p.id).toBeGreaterThan(0);
        }
    });

    it('covers the rail, the claw, the scores wall, and a screen for each cabinet', () => {
        const ids = PANES.map((p) => p.id);

        for (const id of ['rail', 'claw', 'scores']) expect(ids).toContain(id);
        expect(ids.filter((id) => id.startsWith('screen-')).length).toBeGreaterThan(0);
        expect(ids.filter((id) => id.startsWith('pinball-')).length).toBeGreaterThan(0);
    });

    it('writes a matrix for each pane, a middle in the last column, in the world’s own frame unchanged', () => {
        const out = paneMatrices(WORLD_FRAME);

        expect(out).toHaveLength(PANES.length * 16);
        PANES.forEach((p, i) => {
            [...p.at, 1].forEach((v, k) => expect(out[i * 16 + 12 + k]).toBeCloseTo(v));
            expect(out[i * 16 + 3]).toBe(0);
        });
    });
});
