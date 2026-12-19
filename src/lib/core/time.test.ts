import { describe, expect, it } from 'vitest';
import { breathe, MAX_STEP } from './time';

describe('time', () => {
    it('caps a clock step at a tenth of a second', () => {
        expect(MAX_STEP).toBe(0.1);
    });

    it('breathe lets what is queued run first, then resolves', async () => {
        const order: string[] = [];
        queueMicrotask(() => order.push('micro'));

        await breathe();
        order.push('breathed');

        expect(order).toEqual(['micro', 'breathed']);
    });
});
