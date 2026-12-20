import { describe, expect, it } from 'vitest';
import { tune } from '#lib/environment/control/dials';
import { at } from '#lib/environment/control/transform';
import { Lamp } from './lamp';

const lamp = (breath?: { rate: number; phase?: number; low?: number }) => {
    const l = new Lamp({ radius: 10, colour: [1, 0.5, 0], breath });
    l.place(at([1, 2, 3]));
    return l;
};

describe('Lamp', () => {
    it('is a spot where it is put, at its full reach and in its colour', () => {
        expect(lamp().spot()).toEqual({ at: [1, 2, 3], radius: 10, colour: [1, 0.5, 0] });
    });

    it('breathes between its low and its full reach as the time goes', () => {
        const l = lamp({ rate: 1, low: 0.5 });
        const reaches = [0, 0.25, 0.5, 0.75].map((t) => l.spot(t).radius);

        expect(Math.max(...reaches)).toBeCloseTo(10);
        expect(Math.min(...reaches)).toBeCloseTo(5);
    });

    it('goes dark when switched off and returns when switched on', () => {
        const l = lamp();
        l.set(false);

        expect(l.on).toBe(false);
        expect(l.spot().radius).toBe(0);
        l.set(true);
        expect(l.spot().radius).toBe(10);
    });

    it('takes its reach from the intensity channel, and a new colour from tint', () => {
        const l = lamp();
        tune(l, 'intensity', 0.5);
        l.tint([0, 0, 1]);

        expect(l.spot()).toMatchObject({ radius: 5, colour: [0, 0, 1] });
    });
});
