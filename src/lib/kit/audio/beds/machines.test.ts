import { describe, expect, it } from 'vitest';
import { tuneNote } from '#lib/kit/audio/mixer/audio-room';
import { BEDS } from './beds';
import { MACHINES, MACHINE_CEILING } from './machines';

describe('beds and soft machines', () => {
    it('keeps every machine under the ceiling, and every bed with something to play', () => {
        for (const machine of Object.values(MACHINES)) {
            expect(machine.level).toBeLessThanOrEqual(MACHINE_CEILING);
        }
        for (const bed of Object.values(BEDS)) {
            expect('noise' in bed || 'tones' in bed).toBe(true);
            expect(bed.level).toBeGreaterThan(0);
            expect(bed.level).toBeLessThanOrEqual(1);
        }
    });

    it('plays no tune from a bed', () => {
        expect(tuneNote({ id: 'x', gain: 1, pan: 0, sound: { bed: 'hall' } }, 0)).toBeUndefined();
    });
});
