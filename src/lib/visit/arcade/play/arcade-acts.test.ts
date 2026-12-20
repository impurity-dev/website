import { describe, expect, it } from 'vitest';
import { FLOOR, grant, present } from './arcade-acts';

describe('the arcade floor', () => {
    it('starts with nothing in the tray, the chute or the slot', () => {
        expect(present(FLOOR, 'token')).toBe(false);
        expect(present(FLOOR, 'prize')).toBe(false);
        expect(present(FLOOR, 'strip')).toBe(false);
        expect(present(FLOOR, 'anything else')).toBe(true);
    });

    it('shows a token once one is in the tray', () => {
        expect(present({ ...FLOOR, tray: 2 }, 'token')).toBe(true);
    });

    it('puts the grant in the glove, and says so a second time', () => {
        const first = grant(FLOOR);
        const state = first.state ?? FLOOR;
        expect(state.carried).toContain('sudo');
        expect(grant(state).state?.carried.filter((c) => c === 'sudo').length ?? 1).toBe(1);
    });
});
