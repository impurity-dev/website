import { describe, expect, it } from 'vitest';
import { fail, flags, ok } from './result';

describe('result', () => {
    it('hands back the arguments, or why they are refused', () => {
        expect(ok(['a'])).toEqual({ ok: true, args: ['a'] });
        expect(fail('no')).toEqual({ ok: false, error: 'no' });
    });

    it('splits flags from the rest', () => {
        expect(flags(['-a', 'dir', '-l', 'x'])).toEqual({ flags: '-a-l', rest: ['dir', 'x'] });
        expect(flags([])).toEqual({ flags: '', rest: [] });
    });
});
