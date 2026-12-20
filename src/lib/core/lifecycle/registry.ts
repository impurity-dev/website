/**
 * Named things, each once, in the order they were added. `add` refuses a name taken, `get` throws on
 * a name missing (a typo is a fault, not a quiet `undefined`), `find` is the lookup that may miss.
 */
export type RegistryProps = {
    /** What it holds, for the words of a fault ("no realm \"x\""). */
    what?: string;
};

export class Registry<T> implements Iterable<[string, T]> {
    private readonly items = new Map<string, T>();
    private readonly what: string;

    constructor(props: RegistryProps = {}) {
        this.what = props.what ?? 'entry';
    }

    /** Add a new name; a name already there is a fault. */
    add(name: string, value: T): T {
        if (this.items.has(name)) throw new Error(`${this.what} "${name}" is already added`);
        this.items.set(name, value);
        return value;
    }

    /** Add the name, or replace what it holds. */
    put(name: string, value: T): T {
        this.items.set(name, value);
        return value;
    }

    get(name: string): T {
        if (!this.items.has(name)) throw new Error(`no ${this.what} "${name}"`);
        return this.items.get(name) as T;
    }

    find(name: string): T | undefined {
        return this.items.get(name);
    }

    /** What the name holds, made and added first if it is not there yet. */
    ensure(name: string, make: () => T): T {
        if (!this.items.has(name)) this.items.set(name, make());
        return this.items.get(name) as T;
    }

    has(name: string): boolean {
        return this.items.has(name);
    }

    delete(name: string): boolean {
        return this.items.delete(name);
    }

    clear(): void {
        this.items.clear();
    }

    get size(): number {
        return this.items.size;
    }

    names(): IterableIterator<string> {
        return this.items.keys();
    }

    values(): IterableIterator<T> {
        return this.items.values();
    }

    entries(): IterableIterator<[string, T]> {
        return this.items.entries();
    }

    [Symbol.iterator](): IterableIterator<[string, T]> {
        return this.items.entries();
    }
}
