/**
 * A table with one entry for each of `keys`, made by `make`: a `Record<K, V>` that is complete by
 * construction (`Object.fromEntries` only says `{ [key: string]: V }`). The one place that says so.
 */
export const tableOf = <K extends string, V>(keys: readonly K[], make: (key: K) => V): Record<K, V> => {
    const table = {} as Record<K, V>;
    for (const key of keys) table[key] = make(key);
    return table;
};

/** The entries of a table, with the keys as typed (`Object.entries` only says `string`). */
export const entriesOf = <K extends string, V>(table: Readonly<Partial<Record<K, V>>>): [K, V][] => Object.entries(table) as [K, V][];
