import { describe, expect, it } from 'vitest';
import { Repository } from './repository';
import { MemoryStore } from './storage';

class Probe extends Repository {
    read = (key: string, fallback?: unknown) => this.readJson(key, fallback);
    write = (key: string, value: unknown) => this.writeJson(key, value);
    text = (key: string) => this.readText(key);
    put = (key: string, text: string) => this.writeText(key, text);
}

const blocked = () => {
    throw new Error('blocked');
};

describe('Repository', () => {
    it('round-trips JSON and text through its store', () => {
        const probe = new Probe({ storage: new MemoryStore() });
        probe.write('a', { n: 1 });
        probe.put('b', 'plain');
        expect(probe.read('a')).toEqual({ n: 1 });
        expect(probe.text('b')).toBe('plain');
    });

    it('gives the fallback for a missing key, rubbish, and a blocked store', () => {
        const store = new MemoryStore();
        store.setItem('bad', '{nope');
        expect(new Probe({ storage: store }).read('bad', 'x')).toBe('x');
        expect(new Probe({ storage: store }).read('missing', 7)).toBe(7);
        const stuck = { getItem: blocked, setItem: blocked };
        expect(new Probe({ storage: stuck }).read('a', 'none')).toBe('none');
        expect(new Probe({ storage: stuck }).text('a')).toBeUndefined();
    });

    it('drops a write that fails', () => {
        const stuck = { getItem: () => null, setItem: blocked };
        expect(() => new Probe({ storage: stuck }).write('a', 1)).not.toThrow();
    });
});
