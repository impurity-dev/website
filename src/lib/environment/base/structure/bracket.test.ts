import { describe, expect, it } from 'vitest';
import type { Put } from '#lib/engine/voxels/facade';
import { at } from '#lib/environment/control/transform';
import { Bracket } from './bracket';

describe('Bracket', () => {
    it('reaches out from its wall, an arm above and an arm below its middle', () => {
        const arms = new Bracket({ side: -1, reach: 3 });
        arms.place(at([-20, 10, 4]));
        const made: [number, number][] = [];
        arms.emit(((u, y) => made.push([u, y])) as Put);

        expect(new Set(made.map(([, y]) => y))).toEqual(new Set([13, 7]));
        expect(Math.min(...made.map(([u]) => u))).toBe(-20);
        expect(Math.max(...made.map(([u]) => u))).toBeGreaterThan(-18.5);
    });
});
