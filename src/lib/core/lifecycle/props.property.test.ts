import { describe, expect } from 'vitest';
import { fc, property } from '#lib/_test/property';
import { withDefaults } from './props';

const KEYS = fc.constantFrom('a', 'b', 'c', 'd', 'e');
const VALUE = fc.oneof(fc.integer(), fc.string(), fc.boolean(), fc.constant(null));
const BAG = fc.dictionary(KEYS, VALUE);
const MAYBE = fc.dictionary(KEYS, fc.oneof(VALUE, fc.constant(undefined)));

describe('withDefaults, for any props and defaults', () => {
    property('a given field wins, and nothing is lost', [MAYBE, BAG], (given, defaults) => {
        const got = withDefaults<Record<string, unknown>, Record<string, unknown>>(given, defaults);
        for (const key of new Set([...Object.keys(given), ...Object.keys(defaults)])) {
            const value = given[key] !== undefined ? given[key] : defaults[key];
            if (value === undefined) expect(key in got).toBe(false);
            else expect(got[key]).toBe(value);
        }
    });

    property('leaves its arguments alone', [MAYBE, BAG], (given, defaults) => {
        const [before, kept] = [structuredClone(given), structuredClone(defaults)];
        withDefaults<Record<string, unknown>, Record<string, unknown>>(given, defaults);
        expect(given).toEqual(before);
        expect(defaults).toEqual(kept);
    });
});
