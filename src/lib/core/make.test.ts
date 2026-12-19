import { describe, expect, it } from 'vitest';
import { construct } from './make';

class Pair {
    constructor(
        readonly left: number,
        readonly right: string
    ) {}
}

describe('construct', () => {
    it('makes a part of the class it is handed, passing the arguments through', () => {
        const part = construct(Pair, 3, 'x');

        expect(part).toBeInstanceOf(Pair);
        expect([part.left, part.right]).toEqual([3, 'x']);
    });

    it('makes a new part on every call', () => {
        expect(construct(Pair, 1, 'a')).not.toBe(construct(Pair, 1, 'a'));
    });
});
