import { Registry } from '#lib/core/lifecycle/registry';

/** What a class needs of browser storage: read a key, write a key. A test hands in a `Map`-backed one. */
export type KeyValueStore = Pick<Storage, 'getItem' | 'setItem'>;

/** A store held in memory: for tests, and for a visit with no storage to use. */
export class MemoryStore implements KeyValueStore {
    private readonly items = new Registry<string>({ what: 'item' });

    getItem = (key: string) => this.items.find(key) ?? null;
    setItem = (key: string, value: string) => void this.items.put(key, value);
}
