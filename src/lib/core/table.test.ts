import { describe, expect, it } from 'vitest';
import { entriesOf, tableOf } from './table';

describe('tableOf', () => {
    it('has an entry for each key, made from the key', () => {
        const table = tableOf(['a', 'bb'] as const, (k) => k.length);
        expect(table).toEqual({ a: 1, bb: 2 });
    });

    it('is empty for no keys', () => {
        expect(tableOf([] as readonly string[], () => 1)).toEqual({});
    });
});

describe('entriesOf', () => {
    it('lists the entries as they are', () => {
        expect(entriesOf({ a: 1, b: 2 } as Record<'a' | 'b', number>)).toEqual([
            ['a', 1],
            ['b', 2]
        ]);
    });
});
