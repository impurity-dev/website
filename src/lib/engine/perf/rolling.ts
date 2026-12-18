export type RollingStatsProps = {
    /** How many readings it keeps. */
    size?: number;
};

/** The last `size` readings of one number, and what they say: the mean, the worst and the 95th percentile. */
export class RollingStats {
    private readonly values: number[] = [];
    private next = 0;

    private readonly size: number;

    constructor(props: RollingStatsProps = {}) {
        this.size = props.size ?? 120;
    }

    push = (value: number) => {
        if (this.values.length < this.size) this.values.push(value);
        else this.values[this.next] = value;
        this.next = (this.next + 1) % this.size;
    };

    clear = () => {
        this.values.length = 0;
        this.next = 0;
    };

    get count() {
        return this.values.length;
    }

    get mean() {
        return this.values.length ? this.values.reduce((a, b) => a + b, 0) / this.values.length : 0;
    }

    get max() {
        return this.values.length ? Math.max(...this.values) : 0;
    }

    /** The reading 95 in 100 are at or under: the stutter the mean hides. */
    get p95() {
        if (!this.values.length) return 0;
        const sorted = [...this.values].sort((a, b) => a - b);
        return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1)];
    }
}
