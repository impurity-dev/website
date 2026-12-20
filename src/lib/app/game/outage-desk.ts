import type { Takedowns } from '#lib/kit/shell';

export type OutageDeskProps = {
    /** What goes down and comes back (`Outages`). */
    outages: Takedowns;
    /** Number `i` was just taken down: a sound, a word to whoever listens. */
    onKilled?: (i: number) => void;
};

/** The shell's way to take drones or services down: the outages, and what a kill sets off. */
export class OutageDesk implements Takedowns {
    constructor(private readonly props: OutageDeskProps) {}

    status = () => this.props.outages.status();

    kill = (i: number) => {
        const killed = this.props.outages.kill(i);
        if (killed) this.props.onKilled?.(i);
        return killed;
    };
}
