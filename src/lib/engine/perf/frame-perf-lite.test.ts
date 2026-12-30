import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EngineContext, SurfaceContext } from '@babylonjs/lite';

const lite = vi.hoisted(() => ({
    getRenderTaskGpuTimings: vi.fn(() => ({ tasks: [{ name: 'scene', durationMs: 2 }] })),
    isGpuTimingSupported: vi.fn(() => true),
    resizeSurface: vi.fn(),
    setGpuTimingEnabled: vi.fn(),
    setRenderTaskGpuTimingEnabled: vi.fn(() => Promise.resolve())
}));
vi.mock('@babylonjs/lite', () => lite);

import { LiteTiming, pixelCap } from './frame-perf';

const engine = {
    gpuFrameTimeMs: 3.5,
    drawCallCount: 42,
    surfaces: [{ canvas: { width: 800, height: 600 } }]
} as unknown as EngineContext;

describe('LiteTiming', () => {
    beforeEach(() => vi.clearAllMocks());

    it('reads support, frame time, passes, draws and canvas size from the engine', () => {
        const timing = new LiteTiming({ engine });
        expect(timing.supported).toBe(true);
        expect(lite.isGpuTimingSupported).toHaveBeenCalledWith(engine);
        expect(timing.frameMs).toBe(3.5);
        expect(timing.tasks).toEqual([{ name: 'scene', durationMs: 2 }]);
        expect(timing.drawCalls).toBe(42);
        expect(timing.pixels).toEqual([800, 600]);
    });

    it('switches both of Lite timers together', () => {
        new LiteTiming({ engine }).enable(true);
        expect(lite.setGpuTimingEnabled).toHaveBeenCalledWith(engine, true);
        expect(lite.setRenderTaskGpuTimingEnabled).toHaveBeenCalledWith(engine, true);
    });
});

describe('pixelCap', () => {
    it('draws at one pixel per page pixel when off, at the display scale when on, and resizes', () => {
        const surface = { maxDevicePixelRatio: 0 } as unknown as SurfaceContext;
        const cap = pixelCap(surface);
        cap(true);
        expect(surface.maxDevicePixelRatio).toBe(1);
        cap(false);
        expect(surface.maxDevicePixelRatio).toBe(Infinity);
        expect(lite.resizeSurface).toHaveBeenCalledTimes(2);
    });
});
