/**
 * The small behaviours every entity of the chase is made of, once each (plan 07): a clock that may not have begun, a value
 * eased toward on or off, and a timer that goes off now and then. An entity holds the ones it needs and composes them; none writes
 * its own `Math.min(1, now + dt / seconds)`. Pure.
 */

type StopwatchProps = { seconds?: number };

/** A clock that has not begun until it is started, and counts seconds from then. */
export class Stopwatch {
    /** Seconds since it began (none: it has not). */
    seconds: number | undefined;

    constructor(props: StopwatchProps = {}) {
        this.seconds = props.seconds;
    }

    get running() {
        return this.seconds !== undefined;
    }

    /** Begin (at `from`), or go on if it has. */
    start = (from = 0) => void (this.seconds ??= from);

    /** Back to not begun. */
    stop = () => void (this.seconds = undefined);

    /** A frame passes. */
    tick = (dt: number) => void (this.seconds = this.seconds === undefined ? undefined : this.seconds + dt);
}

type EaseProps = { seconds: number };

/** A value from 0 to 1 that eases toward 1 while `on` and toward 0 while not, over `seconds`. */
export class Ease {
    value = 0;

    constructor(private readonly props: EaseProps) {}

    toward = (on: boolean, dt: number) => (this.value = on ? Math.min(1, this.value + dt / this.props.seconds) : Math.max(0, this.value - dt / this.props.seconds));
}

type CooldownProps = { first: number };

/** Goes off `first` seconds after it begins, then every `every` seconds. */
export class Cooldown {
    private left: number;

    constructor(private readonly props: CooldownProps) {
        this.left = props.first;
    }

    /** Begin again: the first wait over. */
    reset = () => void (this.left = this.props.first);

    /** A frame passes: whether it goes off now (the next wait being `every`). */
    tick = (dt: number, every: number) => {
        this.left -= dt;
        if (this.left > 0) return false;
        this.left = every;
        return true;
    };
}
