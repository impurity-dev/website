import { describe, expect, it } from 'vitest';
import { voiceOf } from './face-speakers';

describe('voices', () => {
    it('gives each speaker a pitch of their own and a default to the rest', () => {
        expect(voiceOf('vesper').pitch).not.toBe(voiceOf('orin').pitch);
        expect(voiceOf('overrun').pitch).toBeLessThan(voiceOf('butler').pitch);
    });
});
