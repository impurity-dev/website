import { describe, expect, it } from 'vitest';
import type { Put } from '#lib/engine/voxels/facade';
import { at } from '#lib/environment/control/transform';
import { PaperLantern } from './paper-lantern';
import { Wire } from './wire';

type Cube = [number, number, number];
const cubes = (emit: (put: Put) => void): Cube[] => {
    const out: Cube[] = [];
    emit((u, y, s) => out.push([u, y, s]));
    return out;
};

describe('Wire', () => {
    it('hangs from its near end by `sag` at the middle and meets its far end skewed along', () => {
        const wire = new Wire({ span: 10, sag: 2, skew: 3, thin: 0.5 });
        wire.place(at([-5, 20, 7]));
        const made = cubes(wire.emit);

        expect(made[0]).toEqual([-5, 20, 7]);
        expect(Math.min(...made.map(([, y]) => y))).toBeCloseTo(18, 1);
        expect(Math.max(...made.map(([, , s]) => s))).toBeGreaterThan(9.5);
    });
});

describe('PaperLantern', () => {
    it('is two by two and three tall with a dark cap at each end, from its top', () => {
        const lantern = new PaperLantern({ thin: 0.5 });
        lantern.place(at([1, 10, 2]));
        const made = cubes(lantern.emit);

        expect(made).toHaveLength(12 + 8);
        expect(Math.max(...made.map(([, y]) => y))).toBeCloseTo(10.5);
        expect(Math.min(...made.map(([, y]) => y))).toBeCloseTo(8.5);
    });
});
