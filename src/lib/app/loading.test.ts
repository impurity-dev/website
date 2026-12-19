import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAppLoads } from './loading';

afterEach(() => vi.unstubAllGlobals());

describe('createAppLoads', () => {
    it('names the loads of the chooser and the scan, none of them started', () => {
        const loads = createAppLoads();

        expect(loads.fonts.name).toBe('fonts');
        expect(loads.gpu.name).toBe('gpu');
        expect(loads.code.name).toBe('viewport-code');
        expect(loads.fonts.is('idle')).toBe(true);
    });

    it('waits on both weights of the page font', async () => {
        const load = vi.fn(async () => []);
        vi.stubGlobal('document', { fonts: { load } });
        await createAppLoads().fonts.load();

        expect(load).toHaveBeenCalledWith('400 1em "JetBrains Mono"');
        expect(load).toHaveBeenCalledWith('700 1em "JetBrains Mono"');
    });

    it('reports no 3D when the browser has no GPU, and a ready one when it has an adapter', async () => {
        vi.stubGlobal('navigator', {});
        expect((await createAppLoads().gpu.load()).level).toBe('bad');
        vi.stubGlobal('navigator', { gpu: { requestAdapter: async () => ({ info: { isFallbackAdapter: false } }) } });

        expect((await createAppLoads().gpu.load()).level).toBe('ok');
    });
});
