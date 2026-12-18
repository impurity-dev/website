import { describe, expect, it, vi } from 'vitest';
import { FramePerf, type GpuTiming } from './frame-perf';
import { RollingStats } from './rolling';

const timing = (over: Partial<GpuTiming> = {}): GpuTiming => ({
    supported: true,
    enable: vi.fn(),
    frameMs: 4,
    tasks: [{ name: 'scene', durationMs: 3 }],
    drawCalls: 12,
    pixels: [1600, 900],
    ...over
});

describe('Rolling', () => {
    it('reads the mean, the worst and the 95th percentile of the last readings', () => {
        const r = new RollingStats({ size: 100 });
        for (let i = 1; i <= 100; i++) r.push(i);
        expect(r.mean).toBe(50.5);
        expect(r.max).toBe(100);
        expect(r.p95).toBe(95);
    });

    it('forgets the oldest once full', () => {
        const r = new RollingStats({ size: 3 });
        [1, 2, 3, 10].forEach(r.push);
        expect(r.count).toBe(3);
        expect(r.max).toBe(10);
        expect(r.mean).toBe(5);
    });
});

describe('FramePerf', () => {
    it('measures nothing, and installs no timer, until toggled on', () => {
        const gpu = timing();
        const perf = new FramePerf({ timing: gpu });
        perf.tick(0.016);
        expect(perf.time('x', () => 7)).toBe(7);
        expect(perf.report().frame.mean).toBe(0);
        expect(gpu.enable).not.toHaveBeenCalledWith(true);
        perf.toggle();
        expect(gpu.enable).toHaveBeenCalledWith(true);
    });

    it('reports frame, GPU, passes, parts and draws once on', () => {
        const perf = new FramePerf({ timing: timing() });
        perf.toggle();
        perf.time('world', () => undefined);
        perf.tick(0.02);
        const report = perf.report();
        expect(report.fps).toBeCloseTo(50);
        expect(report.gpu.mean).toBe(4);
        expect(report.tasks).toEqual([{ name: 'scene', ms: 3 }]);
        expect(report.sections.map((s) => s.name)).toEqual(['world']);
        expect(report.drawCalls).toBe(12);
    });

    it('switches a knob and starts the readings afresh', () => {
        const perf = new FramePerf({ timing: timing() });
        const apply = vi.fn();
        perf.knob('banks', apply);
        perf.toggle();
        perf.tick(0.02);
        perf.flip('banks');
        expect(apply).toHaveBeenCalledWith(true);
        expect(perf.report().frame.mean).toBe(0);
        expect(perf.report().knobs).toEqual([{ name: 'banks', off: true }]);
    });

    it('stops the timers when toggled off', () => {
        const gpu = timing();
        const perf = new FramePerf({ timing: gpu });
        perf.toggle();
        perf.toggle();
        expect(gpu.enable).toHaveBeenLastCalledWith(false);
    });
});
