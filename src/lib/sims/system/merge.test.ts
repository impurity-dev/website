import { describe, expect, it } from 'vitest';
import { seeded } from './random';
import { apply, concurrent, descends, emptyOf, kindOf, merge, read, seenBy, tagsOf, type Datum, type Write } from './merge';

const stamp = (wall: number, node: string) => ({ wall, logical: 0, node });

describe('version vectors', () => {
    it('tell what has seen what', () => {
        expect(descends({ a: 2, b: 1 }, { a: 1 })).toBe(true);
        expect(descends({ a: 1 }, { a: 2 })).toBe(false);
        expect(concurrent({ a: 1 }, { b: 1 })).toBe(true);
        expect(concurrent({ a: 2, b: 1 }, { a: 1 })).toBe(false);
    });
});

describe('last writer wins (a register)', () => {
    it('agrees everywhere, and says what it costs: the concurrent loser is gone', () => {
        const a = apply(undefined, { kind: 'register', value: 'degraded', stamp: stamp(10, 'a') });
        const b = apply(undefined, { kind: 'register', value: 'down', stamp: stamp(11, 'b') });
        expect(read(merge(a, b))).toBe('down');
        expect(read(merge(b, a))).toBe('down');
        // the write that lost is nowhere in the merged copy: acceptable for a status, not for much else
        expect(JSON.stringify(merge(a, b))).not.toContain('degraded');
    });
});

describe('an add-wins set', () => {
    const add = (held: Datum | undefined, element: string, tag: string) => apply(held, { kind: 'add', element, tag });

    it('keeps an add that was concurrent with a remove of the same element', () => {
        const base = add(undefined, 'book', 't1');
        // one replica removes what it saw, another adds the same element again meanwhile
        const removed = apply(base, {
            kind: 'remove',
            element: 'book',
            seen: base.kind === 'set' ? tagsOf(base, 'book') : []
        });
        const readded = add(base, 'book', 't2');
        expect(read(removed)).toBe('');
        expect(read(merge(removed, readded))).toBe('book');
        expect(read(merge(readded, removed))).toBe('book');
    });

    it('removes what the remover saw', () => {
        const base = add(add(undefined, 'a', 't1'), 'b', 't2');
        const next = apply(base, {
            kind: 'remove',
            element: 'a',
            seen: base.kind === 'set' ? tagsOf(base, 'a') : []
        });
        expect(read(next)).toBe('b');
    });
});

describe('a counter', () => {
    it('loses no increment made at different places at once', () => {
        let a = apply(undefined, { kind: 'increment', node: 'a', by: 5 });
        const b = apply(undefined, { kind: 'increment', node: 'b', by: 3 });
        a = apply(a, { kind: 'increment', node: 'a', by: -1 });
        expect(read(merge(a, b))).toBe('7');
        expect(read(merge(b, a))).toBe('7');
    });
});

describe('a document with siblings', () => {
    it('keeps both of two writes that did not know of each other, until one has seen both', () => {
        const first = apply(undefined, { kind: 'document', value: 'v1', node: 'a', seen: {} });
        // two writers both read v1, then each writes
        const left = apply(first, {
            kind: 'document',
            value: 'from-a',
            node: 'a',
            seen: seenBy(first)
        });
        const right = apply(first, {
            kind: 'document',
            value: 'from-b',
            node: 'b',
            seen: seenBy(first)
        });
        const both = merge(left, right);
        expect(both.kind === 'document' && both.siblings).toHaveLength(2);
        expect(read(both)).toContain('from-a');
        expect(read(both)).toContain('from-b');
        // a writer that has seen both replaces both
        const resolved = apply(both, {
            kind: 'document',
            value: 'settled',
            node: 'c',
            seen: seenBy(both)
        });
        expect(read(resolved)).toBe('settled');
    });

    it('replaces what the writer saw, so a plain update leaves one version', () => {
        const first = apply(undefined, { kind: 'document', value: 'v1', node: 'a', seen: {} });
        const second = apply(first, {
            kind: 'document',
            value: 'v2',
            node: 'a',
            seen: seenBy(first)
        });
        expect(read(second)).toBe('v2');
    });
});

describe('merging', () => {
    const writes = (random: () => number): { key: string; write: Write }[] => {
        const nodes = ['a', 'b', 'c'];
        const out: { key: string; write: Write }[] = [];
        for (let i = 0; i < 18; i++) {
            const node = nodes[Math.floor(random() * 3)];
            const pick = Math.floor(random() * 4);
            if (pick === 0)
                out.push({
                    key: 'status:x',
                    write: {
                        kind: 'register',
                        value: `s${i}`,
                        stamp: stamp(Math.floor(random() * 50), node)
                    }
                });
            else if (pick === 1)
                out.push({
                    key: 'cart:x',
                    write: { kind: 'add', element: `e${i % 4}`, tag: `${node}${i}` }
                });
            else if (pick === 2) out.push({ key: 'count:x', write: { kind: 'increment', node, by: 1 + (i % 3) } });
            else
                out.push({
                    key: 'profile:x',
                    write: { kind: 'document', value: `d${i}`, node, seen: {} }
                });
        }
        return out;
    };

    const shuffle = <T>(items: T[], random: () => number) =>
        items
            .map((item) => [random(), item] as const)
            .sort((x, y) => x[0] - y[0])
            .map(([, item]) => item);

    it('gives the same answer in any order and when anything arrives twice', () => {
        for (let seed = 1; seed <= 40; seed++) {
            const random = seeded(seed);
            const all = writes(random);
            // each write's own effect, merged: what a replica holds after it has seen the write
            const effects = all.map(({ key, write }) => ({ key, datum: apply(undefined, write) }));
            const finish = (list: typeof effects) => {
                const held = new Map<string, Datum>();
                for (const { key, datum } of list) {
                    const before = held.get(key);
                    held.set(key, before ? merge(before, datum) : datum);
                }
                return [...held]
                    .map(([k, d]) => `${k}=${JSON.stringify(d)}`)
                    .sort()
                    .join(';');
            };
            const once = finish(effects);
            expect(finish(shuffle(effects, seeded(seed + 100)))).toBe(once);
            expect(finish([...effects, ...shuffle(effects, seeded(seed + 200))])).toBe(once);
        }
    });

    it('refuses to mix kinds, and knows the kind of a key', () => {
        expect(() => merge(emptyOf('set'), emptyOf('counter'))).toThrow();
        expect(kindOf('cart:7')).toBe('set');
        expect(kindOf('count:7')).toBe('counter');
        expect(kindOf('profile:7')).toBe('document');
        expect(kindOf('status:7')).toBe('register');
        expect(kindOf('other:7')).toBe('register');
    });
});
