export type OutagesProps = {
    count: number;
    seconds: number;
};

/** Which of a numbered set of things are down, and for how much longer. */
export class Outages {
    private readonly down: number[];

    private readonly seconds: number;

    constructor(props: OutagesProps) {
        const { count, seconds } = props;
        this.seconds = seconds;
        this.down = Array<number>(count).fill(0);
    }

    /** Seconds each has left on the ground (0 = up). */
    status = (): readonly number[] => [...this.down];

    remaining = (i: number) => this.down[i] ?? 0;

    /** False if there is no such thing or it is already down. */
    kill = (i: number) => {
        if (this.down[i] !== 0) return false;
        this.down[i] = this.seconds;
        return true;
    };

    tick = (dt: number) => {
        this.down.forEach((left, i) => (this.down[i] = Math.max(0, left - dt)));
    };

    /** One bit for each that is down. */
    get mask() {
        return this.down.reduce((mask, left, i) => (left > 0 ? mask | (1 << i) : mask), 0);
    }
}
