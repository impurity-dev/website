import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { PROPERTY_SEED, property } from './property';

const sample = () => fc.sample(fc.integer(), { numRuns: 5, seed: PROPERTY_SEED });

describe('property', () => {
    it('gives the same cases for the same seed', () => {
        expect(sample()).toEqual(sample());
    });

    it('runs its predicate over generated values', async () => {
        const seen: number[] = [];
        await fc.assert(
            fc.property(fc.integer(), async (n) => void seen.push(n)),
            { numRuns: 10, seed: PROPERTY_SEED }
        );
        expect(seen).toHaveLength(10);
    });

    property('passes what is always true', [fc.integer(), fc.integer()], (a, b) => {
        expect(a + b).toBe(b + a);
    });

    it('names the seed when a property fails', async () => {
        let message = '';
        try {
            await fc.assert(
                fc.property(fc.integer(), async (n) => expect(n).toBe(1)),
                {
                    numRuns: 5,
                    seed: PROPERTY_SEED
                }
            );
        } catch (error) {
            message = (error as Error).message;
        }
        expect(message).toContain(`seed: ${PROPERTY_SEED}`);
    });
});
