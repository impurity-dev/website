import { describe, expect, it } from 'vitest';
import { gained } from './check-suppressions.mjs';

const base = { 'a.ts': { 'oop/constructor-props': { count: 2 } } };

describe('check-suppressions', () => {
    it('lets the baseline shrink or stay', () => {
        expect(gained(base, base)).toEqual([]);
        expect(gained(base, { 'a.ts': { 'oop/constructor-props': { count: 1 } } })).toEqual([]);
        expect(gained(base, {})).toEqual([]);
    });
    it('fails a higher count, a new file and a new rule', () => {
        expect(gained(base, { 'a.ts': { 'oop/constructor-props': { count: 3 } } })).toHaveLength(1);
        expect(gained(base, { ...base, 'b.ts': { 'oop/no-closure-props': { count: 1 } } })).toHaveLength(1);
        expect(gained(base, { 'a.ts': { ...base['a.ts'], 'oop/no-closure-props': { count: 1 } } })).toHaveLength(1);
    });
});
