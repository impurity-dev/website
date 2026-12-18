/** A typed key for one service. The type parameter is what `get` returns. */
export type Token<T> = { readonly name: string; readonly type?: T };

export const token = <T>(name: string): Token<T> => ({ name });

export type ScopeProps = { parent?: Scope };

/**
 * Builds services lazily, one instance per scope, and lets them go together. A child sees its
 * parent's tokens; disposing a child leaves the parent alone. Constructor arguments stay
 * explicit in each factory: no reflection, no auto-wiring.
 */
export class Scope {
	private readonly factories = new Map<Token<unknown>, (scope: Scope) => unknown>();
	private readonly made = new Map<Token<unknown>, unknown>();
	private readonly children = new Set<Scope>();
	private readonly order: { dispose(): void }[] = [];
	private disposed = false;

	private readonly parent: Scope | undefined;

	constructor(props: ScopeProps = {}) {
		this.parent = props.parent;
	}

	/** How to build `token` in this scope. Throws if it is already provided here. */
	provide = <T>(key: Token<T>, factory: (scope: Scope) => T) => {
		if (this.factories.has(key)) throw new Error(`${key.name} is already provided`);
		this.factories.set(key, factory);
		return this;
	};

	has = (key: Token<unknown>): boolean =>
		this.factories.has(key) || (this.parent?.has(key) ?? false);

	/** The instance: built on first ask in the scope that provides it. */
	get = <T>(key: Token<T>): T => {
		if (this.disposed) throw new Error(`scope is disposed (${key.name})`);
		if (this.made.has(key)) return this.made.get(key) as T;
		const factory = this.factories.get(key);
		if (!factory) {
			if (!this.parent) throw new Error(`${key.name} is not provided`);
			return this.parent.get(key);
		}
		const value = factory(this) as T;
		this.made.set(key, value);
		const part = value as { dispose?: unknown };
		if (typeof part?.dispose === 'function') this.order.push(part as { dispose(): void });
		return value;
	};

	child = (): Scope => {
		const scope = new Scope({ parent: this });
		this.children.add(scope);
		return scope;
	};

	/** Children first, then what this made, newest first. */
	dispose = () => {
		if (this.disposed) return;
		this.disposed = true;
		this.children.forEach((c) => c.dispose());
		this.children.clear();
		this.parent?.children.delete(this);
		while (this.order.length) this.order.pop()!.dispose();
	};
}
