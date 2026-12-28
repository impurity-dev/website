/**
 * How the head eases into looking at something, and out of it. A look is a timed tween of the turn,
 * the short way, on a smooth curve (slow start, slow end), not a spring: nothing swings past, nothing
 * wanders left and right on the way. Every turn of the head that is not the visitor's own goes through
 * one: the story's `direct` (`Gaze`), and a line's `face` or a `glance` (`HeadLook`, by `smoother`);
 * the chase's look back at what pounces or what the deck is on follows it on a spring (`Follow`).
 * Zooming uses `settle`. Pure but for the little it remembers.
 */
import { bearing, looking, towards, turnBetween } from '#lib/engine/cameras/head';
import type { Vec3Tuple } from '#lib/engine/math/math';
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

/** A follow's spring frequency, per second: a half turn comes round in about a second, its fastest near 6 radians a second. */
const FOLLOW_OMEGA = 5;

/** The fastest the head swings while it follows (radians a second): a swing, never a whip round. */
const MAX_SWING = 4;

/** How steep (radians up or down) a thing is when which way round it lies stops counting: from about 55 degrees, none by 70. */
const STEEP = { from: 0.95, to: 1.22 } as const;

/** One step of a follow's spring, no faster than `MAX_SWING` (under reduced motion it may land at once). */
const capped = (was: { value: number }, next: { value: number; speed: number }, delta: number, reduced: boolean) => {
    if (reduced || !(delta > 0)) return next;
    const most = MAX_SWING * delta;
    const moved = Math.max(-most, Math.min(most, next.value - was.value));
    return { value: was.value + moved, speed: Math.max(-MAX_SWING, Math.min(MAX_SWING, next.speed)) };
};

/**
 * The head kept on something that moves and changes (the chase: what pounces, what the deck is on, the pack):
 * the turn off the way ahead is a critically damped spring, so a new thing to look at is swung to, never
 * snapped to, a stride's wobble is smoothed out, and the turn is unwrapped, so a thing crossing straight
 * behind does not flip the head round the other way. Leaves the pose alone while it is at rest.
 */
export class Follow {
    private yaw = { value: 0, speed: 0 };
    private pitch = { value: 0, speed: 0 };
    /** The whole turn to the thing last frame (unwrapped), none while nothing is looked at; and the turn wanted. */
    private full: number | undefined;
    private want: Turn = { yaw: 0, pitch: 0 };

    /** A frame: turn `rest` `amount` (0..1) of the way to `at` (none: back to the way ahead), `delta` seconds on. */
    step = (props: { delta: number; rest: Pose; at: Vec3Tuple | undefined; amount: number; reduced: boolean }): Pose => {
        const { delta, rest, at, amount, reduced } = props;
        const a = bearing(rest);
        const want: Turn = { yaw: 0, pitch: 0 };
        this.want = want;
        if (at && amount > 0) {
            const t = bearing({ position: rest.position, target: at });
            const raw = turnBetween(a.yaw, t.yaw);
            // a new look comes the short way (never wound round by a whole turn); one followed is unwrapped
            // from the last, and nearly overhead or underfoot, where which way round it is means little, the head keeps its turn
            const level = 1 - smoother((Math.abs(t.pitch) - STEEP.from) / (STEEP.to - STEEP.from));
            this.full = this.full === undefined ? raw : this.full + turnBetween(this.full, raw) * level;
            // never round by more than the head can turn to look back (owner, 2026-12-28: a 360): something that crosses behind you and
            // goes on forward would otherwise be followed the long way round
            const most = amount >= 1 ? Math.PI : LOOK_MOST;
            [want.yaw, want.pitch] = [Math.max(-most, Math.min(most, this.full * amount)), (t.pitch - a.pitch) * amount];
        } else this.full = undefined;
        const omega = reduced ? EASE_OMEGA_REDUCED : FOLLOW_OMEGA;
        this.yaw = capped(this.yaw, settle(this.yaw.value, this.yaw.speed, want.yaw, delta, omega), delta, reduced);
        this.pitch = capped(this.pitch, settle(this.pitch.value, this.pitch.speed, want.pitch, delta, omega), delta, reduced);
        const still = Math.abs(this.yaw.value) + Math.abs(this.pitch.value) + Math.abs(this.yaw.speed) + Math.abs(this.pitch.speed) < SETTLED;
        if (this.full === undefined && still) {
            this.clear();
            return rest;
        }
        return looking(rest.position, a.yaw + this.yaw.value, a.pitch + this.pitch.value, a.reach);
    };

    /** How far (radians) the head still has to swing to what it follows. */
    get left() {
        return Math.hypot(this.want.yaw - this.yaw.value, this.want.pitch - this.pitch.value);
    }

    /** A new place: nothing held. */
    clear = () => {
        this.yaw = { value: 0, speed: 0 };
        this.pitch = { value: 0, speed: 0 };
        this.full = undefined;
        this.want = { yaw: 0, pitch: 0 };
    };
}

/** The furthest round (radians) the head is turned to look at what it follows short of an aim: back over the shoulder, never a whole turn. */
export const LOOK_MOST = 2.6;

/** A new look is one that is this far (radians) from the last: a nearer one is the same look, followed. */
const NEW_LOOK = 0.35;
/** Turned this close (radians) to the way ahead, it is there. */
const SETTLED = 0.002;

/**
 * Where the head is wanted when told to look at `to`: a named place (the street's sights) is come round to most of the way, which
 * sits well; a point (a person, a thing that has to be under the cursor) is come round to exactly, so the centre of the view lands on it.
 */
export const lookGoal = (pose: Pose, to: Vec3Tuple, named: boolean): Pose => towards(pose, to, named ? 0.92 : 1);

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
