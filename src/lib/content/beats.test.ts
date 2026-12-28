import { describe, expect, it } from 'vitest';
import { inChase } from './beats';

describe('the chase beats', () => {
    it('run from the mouth breaking out to the cliff, and nothing else', () => {
        for (const beat of ['seen', 'chase1', 'chase4', 'chase7', 'cliff'] as const) expect(inChase(beat), beat).toBe(true);
        for (const beat of ['arcade', 'notice', 'fall', 'through', 'safe'] as const) expect(inChase(beat), beat).toBe(false);
        expect(inChase(undefined)).toBe(false);
    });
});
