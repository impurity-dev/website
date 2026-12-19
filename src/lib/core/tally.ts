/** A number per name that is 0 until set: counts, levels, times since, light on its way to a target. */
export class Tally<K extends string = string> implements Iterable<[K, number]> {
    private readonly counts = new Map<K, number>();

    /** The number, or `fallback` (0) for a name never set. */
    get(name: K, fallback = 0): number {
        return this.counts.get(name) ?? fallback;
    }

    /** The number, or `undefined` for a name never set. */
    find(name: K): number | undefined {
        return this.counts.get(name);
    }

    has(name: K): boolean {
        return this.counts.has(name);
    }

    set(name: K, value: number): this {
        this.counts.set(name, value);
        return this;
    }

    /** Add `by` (1) to the name; returns the new number. */
    add(name: K, by = 1): number {
        const next = this.get(name) + by;
        this.counts.set(name, next);
        return next;
    }

    /** Move the name toward `target` by `rate` (0..1) of the gap; returns the new number. */
    ease(name: K, target: number, rate: number): number {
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

    delete(name: K): boolean {
        return this.counts.delete(name);
    }

    clear(): void {
        this.counts.clear();
    }

    get size(): number {
        return this.counts.size;
    }

    names(): IterableIterator<K> {
        return this.counts.keys();
    }

    values(): IterableIterator<number> {
        return this.counts.values();
    }

    entries(): IterableIterator<[K, number]> {
        return this.counts.entries();
    }

    [Symbol.iterator](): IterableIterator<[K, number]> {
        return this.counts.entries();
    }
}
