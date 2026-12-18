import { construct, type Make } from '#lib/core/make';
import { MAX_STEP } from './time';
import { SystemList, type TickTimer } from './tickable';
import { token } from './scope';

/** The simulations' step: they advance in whole steps of this, whatever the frame rate. */
export const FIXED_STEP = 1 / 60;

export type GameLoopProps = {
    /** Makes the parts this builds for itself; the default calls `new`. */
    make?: Make;
    /** Longest frame taken at once (a stalled tab): the rest of it is lost. */
    maxStep?: number;
    /**
     * Step of the `fixed` systems. Left out, there are none: only `frame` runs, with the
     * frame's own step.
     */
    fixedStep?: number;
    time?: TickTimer;
};

/**
 * One frame of the game, whoever feeds it (the page's clock, Babylon's render loop). The wall
 * time since the last frame is clamped to `maxStep`; the `fixed` systems (the simulations) then
 * run in whole steps of `fixedStep` from what has built up, and the `frame` systems run once
 * with the clamped step. Fixed first: what is drawn reads the state the simulations just left.
 */
export class GameLoop {
    protected readonly make: Make;
    /** Run once a frame with its (clamped) step: what is drawn and heard. */
    readonly frame: SystemList;
    /** Run in whole fixed steps: what must not depend on the frame rate. */
    readonly fixed: SystemList;
    private readonly maxStep: number;
    private readonly fixedStep: number | undefined;
    private owed = 0;

    constructor(props: GameLoopProps = {}) {
        this.make = props.make ?? construct;
        this.maxStep = props.maxStep ?? MAX_STEP;
        this.fixedStep = props.fixedStep;
        this.frame = this.make(SystemList, { time: props.time });
        this.fixed = this.make(SystemList, { time: props.time });
    }

    /** Time every system of both lists with `time` (the world's profiler, built after the loop). */
    timeWith = (time: TickTimer) => {
        this.frame.timeWith(time);
        this.fixed.timeWith(time);
    };

    /** The step the frame's systems are given for `wall` seconds. */
    clamp = (wall: number) => Math.min(this.maxStep, Math.max(0, wall));

    /** Run a frame of `wall` seconds. Returns the clamped step the frame's systems saw. */
    advance = (wall: number): number => {
        const dt = this.clamp(wall);
        const step = this.fixedStep;
        if (step) {
            this.owed += dt;
            // a tolerance, so three steps of a 60th are not a hair short of 0.05
            while (this.owed >= step - 1e-9) {
                this.fixed.update(step);
                this.owed -= step;
            }
            this.owed = Math.max(0, this.owed);
        }
        this.frame.update(dt);
        return dt;
    };
}

/** The visit's fixed-step clock, fed by the page (`app/services.ts`). */
export const VISIT_CLOCK = token<GameLoop>('visit clock');
/** The world's per-frame loop, fed by Babylon's render loop. */
export const RENDER_LOOP = token<GameLoop>('render loop');
