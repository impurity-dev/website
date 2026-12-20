import { describe, expect, it } from 'vitest';
import type { Put } from '#lib/engine/voxels/facade';
import { at } from '#lib/environment/control/transform';
import { VendingMachine } from '#lib/environment/compound/vending/vending-machine';
import { Stall } from './stall';

type Cube = [number, number, number, number | undefined];
const cubes = (emit: (put: Put) => void): Cube[] => {
    const out: Cube[] = [];
    emit((u, y, s, material) => out.push([u, y, s, material]));
    return out;
};

describe('Stall', () => {
    it('lays its cubes from its wall outward, on whichever side it faces', () => {
        const left = new Stall({ side: 1, long: 6 });
        left.place(at([10, 0, 5]));
        const right = new Stall({ side: -1, long: 6 });
        right.place(at([-10, 0, 5]));

        const a = cubes(left.emit);
        const b = cubes(right.emit);

        expect(a.length).toBeGreaterThan(100);
        expect(b.length).toBe(a.length);
        // facing the other way puts every cube on the other side of the wall
        expect(Math.min(...a.map(([u]) => u))).toBeGreaterThan(0);
        expect(Math.max(...b.map(([u]) => u))).toBeLessThan(0);
    });

    it('stands where it is put: every cube is within its run along the street', () => {
        const stall = new Stall({ side: 1, long: 6 });
        stall.place(at([0, 2, 40]));
        const along = cubes(stall.emit).map(([, , s]) => s);

        expect(Math.min(...along)).toBeGreaterThanOrEqual(40 - 1);
        expect(Math.max(...along)).toBeLessThanOrEqual(46 + 1);
    });
});

describe('Stall anchors', () => {
    it('names the counter and the awning, in front of its wall, and no other place', () => {
        const stall = new Stall({ side: -1, long: 8 });
        stall.place(at([-10, 2, 40]));

        expect(stall.anchor('counter').position).toEqual([-5, 5.75, 44]);
        expect(stall.anchor('awning').position[0]).toBeGreaterThan(stall.anchor('counter').position[0]);
        expect(() => stall.anchor('roof')).toThrow("no anchor 'roof'");
    });
});

describe('VendingMachine', () => {
    it('is a case, a lit face and a slot, against its wall', () => {
        const machine = new VendingMachine({ side: 1 });
        machine.place(at([5, 0, 3]));
        const made = cubes(machine.emit);

        expect(made.length).toBeGreaterThan(50);
        expect(Math.max(...made.map(([u]) => u))).toBeLessThanOrEqual(5);
    });
});
