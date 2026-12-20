import { describe, expect, it } from 'vitest';
import type { HungSign } from '#lib/engine/scene/realm';
import { neonState } from './street-neon';

const sign = (over: Partial<HungSign> = {}): HungSign => ({ id: 's', text: 'OPEN', vertical: false, at: [1, 2, 3], size: 2, tone: 'white', anger: 0, ...over });

describe('neonState', () => {
    it('faces along the street unless turned, its across and out at right angles', () => {
        const s = neonState(sign());

        expect(s.across[0] * s.out[0] + s.across[1] * s.out[1]).toBeCloseTo(0);
        expect(Math.hypot(...s.across)).toBeCloseTo(1);
        expect(s.at).toEqual([1, 2, 3]);
        expect(s.lit).toBe(1);
    });

    it('turns with its heading', () => {
        const [a, b] = [neonState(sign(), 0), neonState(sign(), Math.PI / 2)];

        expect(b.across[0]).not.toBeCloseTo(a.across[0]);
        expect(Math.hypot(...b.out)).toBeCloseTo(1);
    });

    it('goes to red as it grows angry, wholly at one', () => {
        const calm = neonState(sign({ anger: 0 })).colour;
        const half = neonState(sign({ anger: 0.5 })).colour;
        const mad = neonState(sign({ anger: 1 })).colour;

        expect(half[1]).toBeLessThan(calm[1]);
        expect(mad[0]).toBeGreaterThan(mad[1]);
        expect(mad[1]).toBeLessThan(0.1);
    });

    it('lights a wrong one a sickly green-white, and an unknown tone as white', () => {
        const wrong = neonState(sign({ wrong: true })).colour;
        const plain = neonState(sign({ tone: 'no-such-tone' })).colour;

        expect(wrong).not.toEqual(plain);
        expect(plain).toEqual(neonState(sign()).colour);
    });

    it('says how it flickers: steady, now and then, or on its own time, and how lit it is', () => {
        expect(neonState(sign()).flicker).toBe(0);
        expect(neonState(sign({ flicker: 'now-and-then' })).flicker).toBe(1);
        expect(neonState(sign({ flicker: 'odd' })).flicker).toBe(2);
        expect(neonState(sign({ lit: 0.3 })).lit).toBe(0.3);
    });
});
