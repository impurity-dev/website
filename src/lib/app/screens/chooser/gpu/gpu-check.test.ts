import { describe, expect, it } from 'vitest';
import { get } from 'svelte/store';
import { GpuCheck } from './gpu-check';

describe('checking the machine', () => {
    it('is checking until an answer is handed on', () => {
        const check = new GpuCheck();
        expect(get(check)).toEqual({ status: undefined, checking: true });
        expect(check.checking).toBe(true);
        check.set({ level: 'bad', text: 'No WebGPU: no 3D.' });
        expect(check.checking).toBe(false);
        expect(get(check).status).toMatchObject({ level: 'bad' });
    });

    it('is checking again if the answer is taken back', () => {
        const check = new GpuCheck();
        check.set({ level: 'ok', text: 'WebGPU ready.' });
        check.set(undefined);
        expect(check.checking).toBe(true);
    });
});
