/**
 * Where a frame's time goes, read from Lite's own GPU timers (WebGPU `timestamp-query`) and the
 * page's clock. Off until asked for: nothing is measured, and no timer is installed, until
 * `toggle`. See `docs/features/rendering.md` ("Frame cost").
 */
import {
    getRenderTaskGpuTimings,
    isGpuTimingSupported,
    resizeSurface,
    setGpuTimingEnabled,
    setRenderTaskGpuTimingEnabled,
    type EngineContext,
    type SurfaceContext
} from '@babylonjs/lite';
import { Registry } from '#lib/core/lifecycle/registry';
import { Tally } from '#lib/core/data/tally';
import { State, StateMachine } from '#lib/core/machine/state-machine';
import { RollingStats } from './rolling';

/** What the profiler reads from the GPU: Lite's, or a stand-in in a test. */
export type GpuTiming = {
    readonly supported: boolean;
    enable: (on: boolean) => void;
    /** The last measured frame's GPU time, in ms (0 before the first readback). */
    readonly frameMs: number;
    readonly tasks: readonly { name: string; durationMs: number }[];
    readonly drawCalls: number;
    /** The canvas's backing size, in pixels. */
    readonly pixels: [number, number];
};

export type LiteTimingProps = { engine: EngineContext };

/** The GPU timing Lite measures, read live from its engine. */
export class LiteTiming implements GpuTiming {
    constructor(private readonly props: LiteTimingProps) {}

    get supported() {
        return isGpuTimingSupported(this.props.engine);
    }

    enable = (on: boolean) => {
        setGpuTimingEnabled(this.props.engine, on);
        void setRenderTaskGpuTimingEnabled(this.props.engine, on);
    };

    get frameMs() {
        return this.props.engine.gpuFrameTimeMs;
    }

    get tasks() {
        return getRenderTaskGpuTimings(this.props.engine).tasks;
    }

    get drawCalls() {
        return this.props.engine.drawCallCount;
    }

    get pixels(): [number, number] {
        const { canvas } = this.props.engine.surfaces[0];
        return [canvas.width, canvas.height];
    }
}

/** A knob that draws at one pixel to the page's (off), whatever the display's scale, or at the display's. */
export const pixelCap = (surface: SurfaceContext) => (off: boolean) => {
    surface.maxDevicePixelRatio = off ? 1 : Infinity;
    resizeSurface(surface);
};

type PerfState = 'off' | 'on';
type PerfEvent = { type: 'toggle' };

export type Reading = { mean: number; p95: number; max: number };

export type PerfReport = {
    on: boolean;
    supported: boolean;
    fps: number;
    /** Wall time between frames: what the eye sees. */
    frame: Reading;
    /** The GPU's part of it. */
    gpu: Reading;
    /** Each pass of the frame graph on the GPU (they can overlap, so they do not sum to `gpu`). */
    tasks: { name: string; ms: number }[];
    /** The page's own work by part, in ms of CPU. */
    sections: { name: string; ms: number }[];
    drawCalls: number;
    pixels: [number, number];
    knobs: { name: string; off: boolean }[];
};

const reading = (r: RollingStats): Reading => ({ mean: r.mean, p95: r.p95, max: r.max });

/** A thing to switch off to see what it cost: the frame's numbers before and after tell. */
type Knob = { off: boolean; apply: (off: boolean) => void };

export type FramePerfProps = { timing: GpuTiming };

/** What measuring starts and stops. */
type PerfBody = { begin(): void; end(): void };

class PerfOffState extends State<PerfState, PerfEvent> {
    readonly to = ['on'] as const;
    override on = { toggle: () => 'on' as const };
}

type PerfOnStateProps = { body: PerfBody };

class PerfOnState extends State<PerfState, PerfEvent> {
    readonly to = ['off'] as const;
    override on = { toggle: () => 'off' as const };

    constructor(private readonly props: PerfOnStateProps) {
        super();
    }

    override enter() {
        this.props.body.begin();
    }

    override exit() {
        this.props.body.end();
    }
}

type PerfMachineProps = { body: PerfBody };

/** Whether the frame is being measured. */
class PerfMachine extends StateMachine<PerfState, PerfEvent> {
    constructor(props: PerfMachineProps) {
        super({ id: 'perf', initial: 'off', states: { off: new PerfOffState(), on: new PerfOnState({ body: props.body }) } });
    }
}

export class FramePerf {
    private readonly state: PerfMachine;
    private readonly frames = new RollingStats();
    private readonly gpu = new RollingStats();
    private readonly tasks = new Registry<RollingStats>({ what: 'GPU task' });
    private readonly sections = new Registry<RollingStats>({ what: 'section' });
    /** This frame's CPU time by part so far (a part may be timed more than once). */
    private readonly spent = new Tally();
    private readonly knobs = new Registry<Knob>({ what: 'knob' });
    private drawCalls = 0;

    constructor(private readonly props: FramePerfProps) {
        this.state = new PerfMachine({ body: { begin: this.begin, end: () => this.props.timing.enable(false) } });
        this.state.start();
    }

    get on() {
        return this.state.is('on');
    }

    toggle = () => this.state.send({ type: 'toggle' });

    /** Start measuring, forgetting what was read. */
    private begin = () => {
        this.props.timing.enable(true);
        for (const rolling of [this.frames, this.gpu]) rolling.clear();
        this.tasks.clear();
        this.sections.clear();
        this.spent.clear();
    };

    /** Run `work`, adding its CPU time to the part `name` for this frame. Free while off. */
    time = <T>(name: string, work: () => T): T => {
        if (!this.on) return work();
        const began = performance.now();
        try {
            return work();
        } finally {
            this.spent.add(name, performance.now() - began);
        }
    };

    /** A thing that can be switched off while measuring; it starts on. */
    knob = (name: string, apply: (off: boolean) => void) => {
        this.knobs.put(name, { off: false, apply });
    };

    flip = (name: string) => {
        const knob = this.knobs.find(name);
        if (!knob) return;
        knob.off = !knob.off;
        knob.apply(knob.off);
        this.frames.clear();
        this.gpu.clear();
    };

    /** The frame has been run, `wall` seconds after the one before. */
    tick = (wall: number) => {
        if (!this.on) return;
        this.frames.push(wall * 1_000);
        this.gpu.push(this.props.timing.frameMs);
        this.drawCalls = this.props.timing.drawCalls;
        for (const { name, durationMs } of this.props.timing.tasks) this.tasks.ensure(name, () => new RollingStats()).push(durationMs);
        for (const [name, ms] of this.spent) this.sections.ensure(name, () => new RollingStats()).push(ms);
        this.spent.clear();
    };

    report = (): PerfReport => ({
        on: this.on,
        supported: this.props.timing.supported,
        fps: this.frames.mean ? 1_000 / this.frames.mean : 0,
        frame: reading(this.frames),
        gpu: reading(this.gpu),
        tasks: [...this.tasks].map(([name, r]) => ({ name, ms: r.mean })),
        sections: [...this.sections].map(([name, r]) => ({ name, ms: r.mean })).sort((a, b) => b.ms - a.ms),
        drawCalls: this.drawCalls,
        pixels: this.props.timing.pixels,
        knobs: [...this.knobs].map(([name, { off }]) => ({ name, off }))
    });

    /** Leave `off`, so a timer installed is taken out. */
    dispose = () => this.state.stop();
}
