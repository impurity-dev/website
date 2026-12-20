/**
 * Runs a simulation in step with real time, for whatever drives it (a panel, the
 * terminal) and follows it. `subscribe` follows the Svelte store contract: it fires when
 * there is something new to draw.
 */

/** Milliseconds between telling followers: the picture moves faster than text needs to. */
const NOTIFY_EVERY = 100;

export abstract class SimRunner {
    paused = false;
    speed = 1;
    private since = 0;
    private revision = 0;
    private readonly followers = new Set<(revision: number) => void>();

    /** Advance the simulation itself, paused or not. */
    abstract advance: (ms: number) => void;

    subscribe = (run: (revision: number) => void) => {
        this.followers.add(run);
        run(this.revision);
        return () => {
            this.followers.delete(run);
        };
    };

    changed = () => {
        this.revision++;
        this.followers.forEach((run) => run(this.revision));
    };

    /** Advance by `ms` of real time. */
    frame = (ms: number) => {
        if (this.paused) return;
        this.advance(ms * this.speed);
        this.since += ms;
        if (this.since >= NOTIFY_EVERY) {
            this.since = 0;
            this.changed();
        }
    };
}
