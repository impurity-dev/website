import { describe, expect, it } from 'vitest';
import { BEDS } from './beds';
import { MACHINES } from './machines';

describe('BEDS', () => {
    it('has a bed for every soft machine, and each has something to play at a level', () => {
        for (const id of Object.keys(MACHINES)) expect(BEDS, id).toHaveProperty(id);
        for (const bed of Object.values(BEDS)) {
            expect('noise' in bed || 'tones' in bed).toBe(true);
            expect(bed.level).toBeGreaterThan(0);
            expect(bed.level).toBeLessThanOrEqual(1);
        }
    });
});
