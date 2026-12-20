import { describe, expect, it } from 'vitest';
import { withDefaults } from './props';

type P = { name: string; size?: number; tag?: string };

describe('withDefaults', () => {
    it('fills what was not given and keeps what was', () => {
        expect(withDefaults<P, { size: number }>({ name: 'a', tag: 't' }, { size: 3 })).toEqual({
            name: 'a',
            size: 3,
            tag: 't'
        });
        expect(withDefaults<P, { size: number }>({ name: 'a', size: 9 }, { size: 3 }).size).toBe(9);
    });
    it('takes the default for a key given as undefined', () => {
        expect(withDefaults<P, { size: number }>({ name: 'a', size: undefined }, { size: 3 }).size).toBe(3);
    });
});
