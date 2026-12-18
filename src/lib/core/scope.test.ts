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
		const root = new Scope()
			.provide(X, () => ({ dispose: () => log.push('x') }))
			.provide(Y, () => ({ dispose: () => log.push('y') }));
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
});
