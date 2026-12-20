import { describe, expect, it } from 'vitest';
import { tune } from '#lib/environment/control/dials';
import { at } from '#lib/environment/control/transform';
import { NeonPanel } from './neon-panel';

const panel = () => new NeonPanel({ id: 's', text: 'OPEN', size: 2, colour: [0.5, 0.5, 1], flicker: 1 });

describe('NeonPanel', () => {
    it('is the words it letters, wherever it is put', () => {
        const p = panel();
        p.place(at([1, 2, 3]));

        expect(p.sign).toEqual({ id: 's', text: 'OPEN', vertical: false, size: 2 });
        expect(p.state()).toMatchObject({ id: 's', at: [1, 2, 3], lit: 1, flicker: 1, colour: [0.5, 0.5, 1] });
    });

    it('faces the way it is told, across and out as given', () => {
        const p = panel();
        p.face([0, -1], [1, 0]);

        expect(p.state()).toMatchObject({ across: [0, -1], out: [1, 0] });
    });

    it('goes to red as `anger` rises, wholly at one', () => {
        const p = panel();
        tune(p, 'anger', 0.5);
        const half = p.state().colour;
        tune(p, 'anger', 1);
        const mad = p.state().colour;

        expect(half[2]).toBeLessThan(1);
        expect(mad).toEqual([1, 0.07, 0.13]);
    });

    it('lights a wrong tube a little sick, and goes dark at `lit` 0', () => {
        const p = panel();
        tune(p, 'wrong', 1);
        const wrong = p.state().colour;
        tune(p, 'lit', 0);

        expect(wrong).not.toEqual([0.5, 0.5, 1]);
        expect(p.state().lit).toBe(0);
    });

    it('takes another tint, and says no channel it does not have', () => {
        const p = panel();
        p.tint([1, 0, 0]);

        expect(p.state().colour).toEqual([1, 0, 0]);
        expect(() => tune(p, 'volume', 1)).toThrow();
    });
});
