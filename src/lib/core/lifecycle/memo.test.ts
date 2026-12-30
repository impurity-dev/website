import { describe, expect, it } from 'vitest';
import { Memo } from './memo';

describe('Memo', () => {
    it('makes a value once per key', () => {
        let made = 0;
        const m = new (class extends Memo<string, { k: string; n: number }> {
            protected make = (k: string) => ({ k, n: ++made });
        })();
        expect(m.get('a')).toBe(m.get('a'));
        expect(m.get('b').n).toBe(2);
        expect(m.size).toBe(2);
    });

    it('makes again after clear', () => {
        let made = 0;
        const m = new (class extends Memo<string, number> {
            protected make = () => ++made;
        })();
        m.get('a');
        m.clear();
        expect(m.has('a')).toBe(false);
        expect(m.get('a')).toBe(2);
    });
});
