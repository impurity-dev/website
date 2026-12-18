import { describe, expect, it } from 'vitest';
import { along, curve, pointOn, progress, stillShown, VISIBLE, wireSet } from './wires';

const places: Record<string, { x: number; y: number }> = {
    a: { x: 0, y: 0 },
    b: { x: 100, y: 0 }
};
const at = (id: string) => places[id];

describe('how long a message is drawn', () => {
    it('stretches quick ones so they can be followed, and leaves slow ones alone', () => {
        const quick = { sent: 100, arrives: 130, lost: false };
        expect(progress(quick, 100 + VISIBLE / 2)).toBeCloseTo(0.5);
        expect(stillShown(quick, 130 + 20)).toBe(true);
        expect(stillShown(quick, 101 + VISIBLE)).toBe(false);
        const slow = { sent: 0, arrives: VISIBLE * 3, lost: false };
        expect(progress(slow, VISIBLE * 3)).toBe(1);
    });
});

describe('wires', () => {
    const wires = wireSet([['b', 'a', 0.2]]);

    it('puts a message on the drawn curve, whichever way it travels', () => {
        const [wire] = wires.values();
        const shape = curve(at(wire.a), at(wire.b), wire.bow);
        for (const t of [0, 0.3, 0.5, 1]) {
            expect(along(wires, at, 'a', 'b', t)).toEqual(pointOn(shape, t));
            const back = along(wires, at, 'b', 'a', t)!;
            expect(back.x).toBeCloseTo(pointOn(shape, 1 - t).x);
            expect(back.y).toBeCloseTo(pointOn(shape, 1 - t).y);
        }
    });

    it('starts and ends on the two nodes, bowing between', () => {
        expect(along(wires, at, 'a', 'b', 0)).toEqual(at('a'));
        expect(along(wires, at, 'a', 'b', 1)).toEqual(at('b'));
        expect(along(wires, at, 'a', 'b', 0.5)!.y).not.toBe(0);
    });

    it('has nothing to say about a message with no wire', () => {
        expect(along(wires, at, 'a', 'z', 0.5)).toBeUndefined();
    });
});
