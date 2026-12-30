import { describe, expect, it } from 'vitest';
import { WORLD_FRAME } from '#lib/engine/voxels/town';
import { neonSigns, SIGNS, signStates } from './arcade-signs';

describe('signs', () => {
    it('hangs each sign once, with words, at a height it can be read from', () => {
        expect(new Set(SIGNS.map((s) => s.id)).size).toBe(SIGNS.length);
        for (const s of SIGNS) {
            expect(s.text.length, s.id).toBeGreaterThan(0);
            expect(s.at[1], s.id).toBeGreaterThan(5);
        }
    });

    it('faces each along a unit step of the floor', () => {
        for (const s of SIGNS) expect(Math.hypot(...s.toward), s.id).toBe(1);
    });

    it('letters the same words, one panel to a sign', () => {
        expect(neonSigns().map((n) => n.id)).toEqual(SIGNS.map((s) => s.id));
        expect(neonSigns().map((n) => n.text)).toEqual(SIGNS.map((s) => s.text));
    });

    it('puts the signs in the world lit, with across at a right angle to out', () => {
        const states = signStates(WORLD_FRAME);

        expect(states).toHaveLength(SIGNS.length);
        for (const s of states) {
            expect(s.lit).toBe(1);
            expect(s.across[0] * s.out[0] + s.across[1] * s.out[1]).toBeCloseTo(0);
        }
    });

    it('puts STAFF ONLY on the door, flickering the most', () => {
        const staff = SIGNS.find((s) => s.id === 'staff')!;

        expect(staff.text).toBe('STAFF ONLY');
        expect(Math.max(...SIGNS.map((s) => s.flicker))).toBe(staff.flicker);
    });
});
