/** Work done once per key: `get` makes the value the first time and hands back the same after. */
export type MemoProps<K, V> = { make: (key: K) => V };

export class Memo<K, V> {
    private readonly made = new Map<K, V>();

    constructor(private readonly props: MemoProps<K, V>) {}

    get(key: K): V {
        if (!this.made.has(key)) this.made.set(key, this.props.make(key));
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
