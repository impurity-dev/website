/**
 * The chase's camera is never snapped: whatever a state change asks of the eyes, the pose
 * already held is carried into it. Pure; the walker owns one of each of these.
 */

/** Radians a second the head may turn at most, and how fast that rate may itself change. */
export const MAX_TURN = 3.5;
export const TURN_ACCEL = 14;

/** The fastest a blend weight may change, per second: no state change takes under 0.4 s. */
export const BLEND_RATE = 1 / 0.4;

/** A value that follows its target as a critically damped spring does: no overshoot, no jump. */
export type SpringProps = {
    value?: number;
    /** Seconds for it to come about all the way to its target. */
    settle?: number;
};

export class Spring {
    private speed = 0;
    value: number;
    private readonly settle: number;

    constructor(props: SpringProps = {}) {
        this.value = props.value ?? 0;
        this.settle = props.settle ?? 0.3;
    }

    step(target: number, dt: number) {
        if (!(dt > 0)) return this.value;
        // critically damped, integrated exactly over the step
        const w = 4 / this.settle;
        const x = this.value - target;
        const e = Math.exp(-w * dt);
        const c = this.speed + w * x;
        this.value = target + (x + c * dt) * e;
        this.speed = (this.speed - w * c * dt) * e;
        return this.value;
    }

    reset(value = 0) {
        this.value = value;
        this.speed = 0;
    }
}

/** A weight that moves toward what is wanted at a bounded rate. */
export type RampProps = { value?: number; rate?: number };

export class Ramp {
    value: number;
    private readonly rate: number;

    constructor(props: RampProps = {}) {
        this.value = props.value ?? 0;
        this.rate = props.rate ?? BLEND_RATE;
    }

    step(target: number, dt: number) {
        const most = this.rate * Math.max(0, dt);
        this.value += Math.max(-most, Math.min(most, target - this.value));
        return this.value;
    }
}

/** The turn rate this frame, its change from `was` held to `accel` radians a second a second. */
export const limitedTurn = (was: number, rate: number, dt: number, accel = TURN_ACCEL) => {
    const most = accel * Math.max(0, dt);
    const next = was + Math.max(-most, Math.min(most, rate - was));
    return Math.max(-MAX_TURN, Math.min(MAX_TURN, next));
};
