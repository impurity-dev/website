import { describe, expect, it } from 'vitest';
import { CellGrid, CellGrid3 } from './cell-grid';

describe('CellGrid', () => {
    it('keeps a value per cell, negative cells too', () => {
        const g = new CellGrid<string>();
        g.set(-3, 4, 'a');
        g.set(4, -3, 'b');
        expect(g.get(-3, 4)).toBe('a');
        expect(g.get(4, -3)).toBe('b');
        expect(g.get(0, 0)).toBeUndefined();
        expect(g.has(-3, 4)).toBe(true);
        expect(g.size).toBe(2);
    });

    it('gives back every cell as it was set, in order', () => {
        const g = new CellGrid<number>();
        const cells: [number, number][] = [
            [5, -7],
            [-100, 20000],
            [0, 0],
            [-1, -1]
        ];
        cells.forEach(([x, z], i) => g.set(x, z, i));
        expect([...g.entries()]).toEqual(cells.map(([x, z], i) => [x, z, i]));
        expect([...g.values()]).toEqual([0, 1, 2, 3]);
    });

    it('ensure makes once; delete and clear empty it', () => {
        const g = new CellGrid<number[]>();
        const a = g.ensure(1, 2, () => []);
        expect(g.ensure(1, 2, () => [9])).toBe(a);
        expect(g.delete(1, 2)).toBe(true);
        g.set(0, 0, []);
        g.clear();
        expect(g.size).toBe(0);
    });

    it('refuses a cell that is not a whole number', () => {
        const g = new CellGrid<number>();
        expect(() => g.set(0.5, 0, 1)).toThrow('not a whole number');
        expect(() => g.get(0, 2 ** 26)).toThrow('not a whole number');
    });
});

describe('CellGrid3', () => {
    it('keeps a value per cell in space, negative cells too', () => {
        const g = new CellGrid3<string>();
        g.set(-1, 2, 3, 'a');
        g.set(3, 2, -1, 'b');
        expect(g.get(-1, 2, 3)).toBe('a');
        expect(g.get(3, 2, -1)).toBe('b');
        expect(g.get(0, 0, 0)).toBeUndefined();
        expect(g.has(3, 2, -1)).toBe(true);
        expect(g.size).toBe(2);
    });

    it('ensure makes once, and a cell out of reach is refused', () => {
        const g = new CellGrid3<number[]>();
        expect(g.ensure(1, 1, 1, () => [])).toBe(g.ensure(1, 1, 1, () => [1]));
        expect([...g.values()]).toHaveLength(1);
        expect(() => g.get(0, 0.5, 0)).toThrow('not a whole number');
    });
});
