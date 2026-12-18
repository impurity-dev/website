import { describe, expect, it } from 'vitest';
import { gpuStatus, type Gpu } from './gpu';

const gives = (adapter: Awaited<ReturnType<Gpu['requestAdapter']>>): Gpu => ({
    requestAdapter: async () => adapter
});

describe('the GPU check', () => {
    it('is bad without WebGPU, without an adapter, or when asking fails', async () => {
        expect((await gpuStatus(undefined)).level).toBe('bad');
        expect((await gpuStatus(gives(null))).level).toBe('bad');
        const refuses: Gpu = { requestAdapter: () => Promise.reject(new Error('blocked')) };
        expect((await gpuStatus(refuses)).level).toBe('bad');
    });

    it('warns of a software adapter, said either way', async () => {
        expect((await gpuStatus(gives({ info: { isFallbackAdapter: true } }))).level).toBe('warn');
        expect((await gpuStatus(gives({ isFallbackAdapter: true }))).level).toBe('warn');
    });

    it('answers in one short line, whatever it finds', async () => {
        for (const gpu of [undefined, gives({ isFallbackAdapter: true }), gives({})]) expect((await gpuStatus(gpu)).text.length).toBeLessThanOrEqual(22);
    });

    it('is ready with a real one', async () => {
        expect((await gpuStatus(gives({ info: { isFallbackAdapter: false } }))).level).toBe('ok');
        expect((await gpuStatus(gives({}))).level).toBe('ok');
    });
});
