import { describe, expect, it } from 'vitest';
import { Scope, token } from './scope';

const A = token<{ dispose(): void; n: number }>('a');
const B = token<{ id: number }>('b');

describe('Scope', () => {
    it('builds lazily, one instance per scope', () => {
        let made = 0;
        const s = new Scope().provide(B, () => ({ id: ++made }));
        expect(made).toBe(0);
        expect(s.get(B)).toBe(s.get(B));
        expect(made).toBe(1);
    });
    it('gives each root its own instance', () => {
        let made = 0;
        const f = () => ({ id: ++made });
        const one = new Scope().provide(B, f);
        const two = new Scope().provide(B, f);
        expect(one.get(B)).not.toBe(two.get(B));
    });
    it('a child sees its parent tokens', () => {
        const parent = new Scope().provide(B, () => ({ id: 1 }));
        const child = parent.child();
        expect(child.get(B)).toBe(parent.get(B));
    });
    it('throws for a token nobody provides', () => {
        expect(() => new Scope().get(B)).toThrow(/not provided/);
    });
    it('disposes in reverse creation order, children first', () => {
        const log: string[] = [];
        const X = token<{ dispose(): void }>('x');
        const Y = token<{ dispose(): void }>('y');
        const Z = token<{ dispose(): void }>('z');
        const root = new Scope().provide(X, () => ({ dispose: () => log.push('x') })).provide(Y, () => ({ dispose: () => log.push('y') }));
        const child = root.child().provide(Z, () => ({ dispose: () => log.push('z') }));
        root.get(X);
        root.get(Y);
        child.get(Z);
        root.dispose();
        expect(log).toEqual(['z', 'y', 'x']);
    });
    it('disposing a child leaves the parent alive', () => {
        const log: string[] = [];
        const root = new Scope().provide(A, () => ({ n: 1, dispose: () => log.push('a') }));
        const child = root.child();
        root.get(A);
        child.dispose();
        expect(log).toEqual([]);
        expect(root.get(A).n).toBe(1);
    });
    it('a transient is built on every ask and never kept or disposed by the scope', () => {
        let made = 0;
        const log: string[] = [];
        const T = token<{ id: number; dispose(): void }>('t');
        const s = new Scope().provide(T, () => ({ id: ++made, dispose: () => log.push('t') }), {
            lifetime: 'transient'
        });
        expect(s.get(T)).not.toBe(s.get(T));
        s.dispose();
        expect(made).toBe(2);
        expect(log).toEqual([]);
    });
    it('override swaps a factory before the first get and refuses after', () => {
        const s = new Scope().provide(B, () => ({ id: 1 }));
        s.override(B, () => ({ id: 2 }));
        expect(s.get(B).id).toBe(2);
        expect(() => s.override(B, () => ({ id: 3 }))).toThrow(/already built/);
    });
    it('a child override leaves the parent instance alone', () => {
        const parent = new Scope().provide(B, () => ({ id: 1 }));
        const child = parent.child().override(B, () => ({ id: 2 }));
        expect([parent.get(B).id, child.get(B).id]).toEqual([1, 2]);
    });
    it('names the chain of a cycle', () => {
        const X = token<object>('x');
        const Y = token<object>('y');
        const s = new Scope().provide(X, (c) => c.get(Y)).provide(Y, (c) => c.get(X));
        expect(() => s.get(X)).toThrow('cycle: x -> y -> x');
        // the chain is cleared after a failure: a later, healthy get still works
        const ok = new Scope().provide(B, () => ({ id: 1 }));
        expect(ok.get(B).id).toBe(1);
    });
    it('validate builds every token and reports the one missing', () => {
        const s = new Scope().provide(B, () => ({ id: 1 }));
        expect(s.validate([B])).toBe(s);
        expect(() => s.validate([A])).toThrow(/a is not provided/);
    });
});
