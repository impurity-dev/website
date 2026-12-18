import { describe, expect, it } from 'vitest';
import { Registry } from './registry';

describe('Registry', () => {
    it('refuses a name added twice and says which', () => {
        const r = new Registry<number>({ what: 'realm' });
        r.add('a', 1);
        expect(() => r.add('a', 2)).toThrow('realm "a" is already added');
        expect(r.get('a')).toBe(1);
    });

    it('throws on a miss from get, and returns undefined from find', () => {
        const r = new Registry<number>();
        expect(() => r.get('x')).toThrow('no entry "x"');
        expect(r.find('x')).toBeUndefined();
    });

    it('iterates in the order added, and put replaces in place', () => {
        const r = new Registry<number>();
        r.add('b', 1);
        r.add('a', 2);
        r.put('b', 3);
        expect([...r.names()]).toEqual(['b', 'a']);
        expect([...r.values()]).toEqual([3, 2]);
        expect([...r]).toEqual([
            ['b', 3],
            ['a', 2]
        ]);
    });

    it('ensure makes once, delete and clear empty it', () => {
        const r = new Registry<number[]>();
        let made = 0;
        const make = () => (made++, []);
        expect(r.ensure('k', make)).toBe(r.ensure('k', make));
        expect(made).toBe(1);
        expect(r.size).toBe(1);
        expect(r.delete('k')).toBe(true);
        r.add('z', []);
        r.clear();
        expect(r.size).toBe(0);
        expect(r.has('z')).toBe(false);
    });
});
