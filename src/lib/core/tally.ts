/** A number per name that is 0 until set: counts, levels, times since, light on its way to a target. */
export class Tally implements Iterable<[string, number]> {
    private readonly counts = new Map<string, number>();

    /** The number, or `fallback` (0) for a name never set. */
    get(name: string, fallback = 0): number {
        return this.counts.get(name) ?? fallback;
    }

    /** The number, or `undefined` for a name never set. */
    find(name: string): number | undefined {
        return this.counts.get(name);
    }

    has(name: string): boolean {
        return this.counts.has(name);
    }

    set(name: string, value: number): this {
        this.counts.set(name, value);
        return this;
    }

    /** Add `by` (1) to the name; returns the new number. */
    add(name: string, by = 1): number {
        const next = this.get(name) + by;
        this.counts.set(name, next);
        return next;
    }

    /** Move the name toward `target` by `rate` (0..1) of the gap; returns the new number. */
    ease(name: string, target: number, rate: number): number {
        const now = this.get(name);
        const next = now + (target - now) * rate;
        this.counts.set(name, next);
        return next;
    }

    /** Take `by` off every name and drop those that reach 0 or below. */
    decay(by: number): void {
        for (const [name, left] of this.counts) {
            if (left - by > 0) this.counts.set(name, left - by);
            else this.counts.delete(name);
        }
    }

    delete(name: string): boolean {
        return this.counts.delete(name);
    }

    clear(): void {
        this.counts.clear();
    }

    get size(): number {
        return this.counts.size;
    }

    names(): IterableIterator<string> {
        return this.counts.keys();
    }

    values(): IterableIterator<number> {
        return this.counts.values();
    }

    entries(): IterableIterator<[string, number]> {
        return this.counts.entries();
    }

    [Symbol.iterator](): IterableIterator<[string, number]> {
        return this.counts.entries();
    }
}
