import { describe, expect, it } from 'vitest';
import { chaserLook } from './chasers';

describe('chaserLook', () => {
    it('is plain: no umbrella, no light, nothing to run with', () => {
        for (let i = 0; i < 20; i++) expect(chaserLook(i)).toMatchObject({ umbrella: false, lit: false });
    });

    it('is the same for the same one, and different for the next', () => {
        expect(chaserLook(3)).toEqual(chaserLook(3));
        expect(chaserLook(3).seed).not.toBe(chaserLook(4).seed);
    });

    it('keeps its seed within 0 to 1, and its height near a person’s', () => {
        for (let i = 0; i < 50; i++) {
            const look = chaserLook(i);

            expect(look.seed).toBeGreaterThanOrEqual(0);
            expect(look.seed).toBeLessThan(1);
            expect(look.height).toBeGreaterThanOrEqual(0.95);
            expect(look.height).toBeLessThanOrEqual(1.15);
        }
    });

    it('takes each of the heads in turn', () => {
        expect(new Set(Array.from({ length: 8 }, (_, i) => chaserLook(i).head)).size).toBe(4);
    });
});
