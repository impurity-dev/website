import type { KeyValueStore } from './storage';

export type RepositoryProps = {
    /** Where it keeps things between visits: the browser service's, or a memory store in a test. */
    storage: KeyValueStore;
};

/**
 * Where a class keeps what must outlive it. Everything that reads or writes browser storage is a
 * subclass of this, one per kind of thing kept: it owns its keys, and the format of what it keeps;
 * nothing else touches a store. Reads that fail or find rubbish give the fallback, and a write
 * that fails is dropped: what is kept is a convenience, never a need.
 */
export class Repository {
    constructor(private readonly props: RepositoryProps) {}

    /** The JSON under `key`, or `fallback` when it is missing or unreadable. */
    protected readJson = (key: string, fallback: unknown = null): unknown => {
        try {
            // eslint-disable-next-line no-restricted-syntax -- this is the one place that reads and writes the browser's storage
            const raw = this.props.storage.getItem(key);
            return raw == null ? fallback : JSON.parse(raw);
        } catch {
            return fallback;
        }
    };

    protected writeJson = (key: string, value: unknown) => this.writeText(key, JSON.stringify(value));

    /** The text under `key`, or none. */
    protected readText = (key: string): string | undefined => {
        try {
            // eslint-disable-next-line no-restricted-syntax -- this is the one place that reads and writes the browser's storage
            return this.props.storage.getItem(key) ?? undefined;
        } catch {
            return undefined;
        }
    };

    protected writeText = (key: string, text: string) => {
        try {
            // eslint-disable-next-line no-restricted-syntax -- this is the one place that reads and writes the browser's storage
            this.props.storage.setItem(key, text);
        } catch {
            // it still holds for this visit
        }
    };
}
