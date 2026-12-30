/** Work done once per key: `get` makes the value the first time and hands back the same after. A subclass says how to `make` one. */
export abstract class Memo<K, V> {
    private readonly made = new Map<K, V>();

    /** The value for a key, made the first time it is asked for. */
    protected abstract make(key: K): V;

    get(key: K): V {
        if (!this.made.has(key)) this.made.set(key, this.make(key));
        return this.made.get(key) as V;
    }

    has(key: K): boolean {
        return this.made.has(key);
    }

    clear(): void {
        this.made.clear();
    }

    get size(): number {
        return this.made.size;
    }
}
