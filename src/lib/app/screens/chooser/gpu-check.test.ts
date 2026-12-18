import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { get } from 'svelte/store';
import { GpuCheck } from './gpu-check';

describe('checking the machine', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('is checking until the answer is in, and never answers sooner than the buffer', async () => {
        const check = new GpuCheck({ gpu: () => undefined, bufferMs: 900 });
        expect(get(check)).toEqual({ status: undefined, checking: true });
        expect(check.checking).toBe(true);
        check.start();
        await vi.advanceTimersByTimeAsync(899);
        expect(check.checking).toBe(true);
        await vi.advanceTimersByTimeAsync(1);
        expect(check.checking).toBe(false);
        // no WebGPU at all is an answer too: no 3D
        expect(get(check).status).toMatchObject({ level: 'bad' });
    });

    it('says what the adapter is', async () => {
        const check = new GpuCheck({
            gpu: () => ({ requestAdapter: async () => ({ info: {} }) }),
            bufferMs: 0
        });
        check.start();
        await vi.advanceTimersByTimeAsync(1);
        expect(get(check).status).toMatchObject({ level: 'ok' });
    });

    it('answers nothing once the page is gone', async () => {
        const check = new GpuCheck({ gpu: () => undefined, bufferMs: 100 });
        check.start();
        check.dispose();
        await vi.advanceTimersByTimeAsync(1000);
        expect(check.checking).toBe(true);
    });
});
