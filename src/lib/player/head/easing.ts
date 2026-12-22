/**
 * How the head eases into looking at something, and out of it. A look is a timed tween of the turn,
 * the short way, on a smooth curve (slow start, slow end), not a spring: nothing swings past, nothing
 * wanders left and right on the way. Every turn of the head that is not the visitor's own goes through
 * one: the story's `direct` (`Gaze`), and a line's `face` or a `glance` (`HeadLook`, by `smoother`).
 * Zooming uses `settle`. Pure but for the little it remembers.
 */
import { bearing, looking, turnBetween } from '#lib/engine/cameras/head';
import type { Pose } from '#lib/engine/cameras/director';

/** Seconds a look takes to come round, and under reduced motion. */
export const LOOK_SECONDS = 0.9;
export const LOOK_SECONDS_REDUCED = 0.1;

/** A spring's own frequency, per second, for what is not a look (the zoom), and under reduced motion. */
export const EASE_OMEGA = 3.2;
export const EASE_OMEGA_REDUCED = 28;

/** 0 to 1 on a smooth curve: slow in, slow out. */
export const smoother = (t: number) => {
    const k = Math.max(0, Math.min(1, t));
    return k * k * k * (k * (k * 6 - 15) + 10);
};

/** One step of a critically damped spring from `value` (moving at `speed`) toward `target`. */
export const settle = (value: number, speed: number, target: number, delta: number, omega: number): { value: number; speed: number } => {
    const away = value - target;
    const push = (speed + omega * away) * delta;
    const decay = Math.exp(-omega * delta);
    return { value: target + (away + push) * decay, speed: (speed - omega * push) * decay };
};

/** How far off the way ahead (radians): round, and up. */
type Turn = { yaw: number; pitch: number };

/** A new look is one that is this far (radians) from the last: a nearer one is the same look, followed. */
const NEW_LOOK = 0.35;
/** Turned this close (radians) to the way ahead, it is there. */
const SETTLED = 0.002;

/**
 * The head's turn from the way ahead to what it is told to look at, and back: a tween over `LOOK_SECONDS`
 * on `smoother`, from wherever it is (so a new look starts from the last, with no snap), the short way.
 * Leaves the pose alone while nothing is looked at and nothing is settling.
 */
export class Gaze {
    private now: Turn = { yaw: 0, pitch: 0 };
    private from: Turn = { yaw: 0, pitch: 0 };
    private to: Turn = { yaw: 0, pitch: 0 };
    private progress = 1;
    private held = false;
    /** Whether something was looked at last frame. */
    private was = false;

    /** A frame: `goal` is the pose wanted, `ahead` the way it was looking before, `engaged` whether something is being looked at. */
    step = (props: { delta: number; goal: Pose; ahead: Pose; engaged: boolean; reduced: boolean }): Pose => {
        const { delta, goal, ahead, engaged, reduced } = props;
        if (!engaged && !this.held) return goal;
        const a = bearing(ahead);
        const g = bearing(goal);
        const want: Turn = engaged ? { yaw: turnBetween(a.yaw, g.yaw), pitch: g.pitch - a.pitch } : { yaw: 0, pitch: 0 };
        if (Math.hypot(want.yaw - this.to.yaw, want.pitch - this.to.pitch) > NEW_LOOK || engaged !== this.was) {
            [this.from, this.to, this.progress] = [{ ...this.now }, want, 0];
        } else this.to = want;
        this.was = engaged;
        this.held = engaged || Math.abs(this.now.yaw) + Math.abs(this.now.pitch) > SETTLED;
        this.progress = Math.min(1, this.progress + delta / (reduced ? LOOK_SECONDS_REDUCED : LOOK_SECONDS));
        const k = smoother(this.progress);
        this.now = { yaw: this.from.yaw + (this.to.yaw - this.from.yaw) * k, pitch: this.from.pitch + (this.to.pitch - this.from.pitch) * k };
        if (!engaged && this.progress >= 1) this.clear();
        return this.held ? looking(ahead.position, a.yaw + this.now.yaw, a.pitch + this.now.pitch, g.reach) : goal;
    };

    /** A new place: nothing held. */
    clear = () => {
        this.now = { yaw: 0, pitch: 0 };
        this.from = { yaw: 0, pitch: 0 };
        this.to = { yaw: 0, pitch: 0 };
        this.progress = 1;
        this.held = false;
        this.was = false;
    };
}
