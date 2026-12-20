import { describe, expect, it } from 'vitest';
import { ATLAS, cellOf, packCells, type NeonSign } from './neon';

const sign = (text: string, vertical = false): NeonSign => ({ id: text, text, vertical, size: 1 });

describe('the picture the signs’ words are drawn in', () => {
    it('gives an upright sign a tall cell, and a level one a wide cell', () => {
        const up = cellOf(sign('カラオケ', true));
        const level = cellOf(sign('NOODLES'));
        expect(up.high).toBeGreaterThan(up.wide * 2);
        expect(level.wide).toBeGreaterThan(level.high * 2);
    });

    it('sets every cell inside it, none over another', () => {
        const cells = Array.from({ length: 30 }, (_, i) => cellOf(sign('レジュメ前'.slice(0, 1 + (i % 5)), i % 2 === 0)));
        const placed = packCells(cells).map((p, i) => ({ ...p, ...cells[i] }));
        for (const a of placed) {
            expect(a.x + a.wide).toBeLessThanOrEqual(ATLAS.width);
            expect(a.y + a.high).toBeLessThanOrEqual(ATLAS.height);
            for (const b of placed) if (a !== b) expect(a.x + a.wide <= b.x || b.x + b.wide <= a.x || a.y + a.high <= b.y || b.y + b.high <= a.y).toBe(true);
        }
    });
});
