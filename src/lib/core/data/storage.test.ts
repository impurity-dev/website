import { describe, expect, it } from 'vitest';
import { MemoryStore } from './storage';

describe('the memory store', () => {
    it('gives back what was set, and null for what was not', () => {
        const store = new MemoryStore();
        expect(store.getItem('a')).toBeNull();
        store.setItem('a', '1');
        expect(store.getItem('a')).toBe('1');
    });
});
