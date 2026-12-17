/** What a class needs of browser storage: read a key, write a key. A test hands in a `Map`-backed one. */
export type KeyValueStore = Pick<Storage, 'getItem' | 'setItem'>;

/**
 * The browser's storage of one kind, or none (server, a locked-down browser). Read once at the
 * root and passed in: nothing else reaches for `localStorage` or `sessionStorage`.
 */
export const browserStorage = (kind: 'local' | 'session'): KeyValueStore | undefined => {
	try {
		return kind === 'local' ? globalThis.localStorage : globalThis.sessionStorage;
	} catch {
		return undefined;
	}
};

/** A store held in memory: for tests, and for a visit with no storage to use. */
export class MemoryStore implements KeyValueStore {
	private readonly items = new Map<string, string>();

	getItem = (key: string) => this.items.get(key) ?? null;
	setItem = (key: string, value: string) => void this.items.set(key, value);
}
