import { describe, expect, it } from 'vitest';
import { SCAN_PASS } from '#lib/kit/audio/primitives';
import { SWEEP_SECONDS } from './sounds';

describe('scanner sounds', () => {
    it('last as long as one pass of the line, the sound in step with the picture', () => {
        expect(SWEEP_SECONDS).toBe(SCAN_PASS);
    });
});
