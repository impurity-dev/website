import { describe as suite, expect, it } from 'vitest';
import { describe } from './describe';

class Realm {
    engine: unknown = { surfaces: [this] };
}

suite('describe', () => {
    it('writes plain data as JSON', () => {
        expect(describe({ a: 1, b: [true, 'x'] })).toBe('{"a":1,"b":[true,"x"]}');
        expect(describe(undefined)).toBe('undefined');
    });

    it('names a class instance instead of opening it, so a realm that loops back does not throw', () => {
        expect(describe({ realm: new Realm(), hub: true })).toBe('{"realm":"[Realm]","hub":true}');
    });

    it('marks a plain object that loops back', () => {
        const loop: Record<string, unknown> = {};
        loop.self = loop;
        expect(describe(loop)).toBe('{"self":"[circular]"}');
    });
});
