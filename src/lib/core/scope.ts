/** A typed key for one service. The type parameter is what `get` returns. */
export type Token<T> = { readonly name: string; readonly type?: T };

export const token = <T>(name: string): Token<T> => ({ name });

export type ScopeProps = { parent?: Scope };

/**
 * `singleton`: built on first ask, kept, and disposed with the scope that provides it.
 * `transient`: built on every ask and never kept; whoever asked owns it (`own(...)`).
 */
export type Lifetime = 'singleton' | 'transient';

export type ProvideOptions = { lifetime?: Lifetime };

type Provider = { factory: (scope: Scope) => unknown; lifetime: Lifetime };

/**
 * Builds services lazily, one instance per scope, and lets them go together. A child sees its
 * parent's tokens; disposing a child leaves the parent alone. Constructor arguments stay
 * explicit in each factory: no reflection, no auto-wiring.
 */
export class Scope {
    private readonly factories = new Map<Token<unknown>, Provider>();
    private readonly made = new Map<Token<unknown>, unknown>();
    private readonly children = new Set<Scope>();
    private readonly order: { dispose(): void }[] = [];
    private disposed = false;
    /** The tokens being built right now, root of the chain first: how a cycle is told. */
    private static building: Token<unknown>[] = [];

    private readonly parent: Scope | undefined;

    constructor(props: ScopeProps = {}) {
        this.parent = props.parent;
    }

    /** How to build `token` in this scope. Throws if it is already provided here. */
    provide = <T>(key: Token<T>, factory: (scope: Scope) => T, options: ProvideOptions = {}) => {
        if (this.factories.has(key)) throw new Error(`${key.name} is already provided`);
        this.factories.set(key, { factory, lifetime: options.lifetime ?? 'singleton' });
        return this;
    };

    /**
     * Replace how `token` is built, for a test: allowed only before the first `get` of it in this
     * scope. A token the parent provides is overridden here, for this scope and its children.
     */
    override = <T>(key: Token<T>, factory: (scope: Scope) => T, options: ProvideOptions = {}) => {
        if (this.made.has(key)) throw new Error(`${key.name} is already built, override it earlier`);
        this.factories.set(key, { factory, lifetime: options.lifetime ?? 'singleton' });
        return this;
    };

    has = (key: Token<unknown>): boolean => this.factories.has(key) || (this.parent?.has(key) ?? false);

    /** The instance: built on first ask in the scope that provides it. */
    get = <T>(key: Token<T>): T => {
        if (this.disposed) throw new Error(`scope is disposed (${key.name})`);
        if (this.made.has(key)) return this.made.get(key) as T;
        const provider = this.factories.get(key);
        if (!provider) {
            if (!this.parent) throw new Error(`${key.name} is not provided`);
            return this.parent.get(key);
        }
        const chain = Scope.building;
        if (chain.includes(key)) {
            const path = [...chain.slice(chain.indexOf(key)), key].map((k) => k.name);
            throw new Error(`cycle: ${path.join(' -> ')}`);
        }
        chain.push(key);
        let value: T;
        try {
            value = provider.factory(this) as T;
        } finally {
            chain.pop();
        }
        if (provider.lifetime === 'transient') return value;
        this.made.set(key, value);
        const part = value as { dispose?: unknown };
        if (typeof part?.dispose === 'function') this.order.push(part as { dispose(): void });
        return value;
    };

    /** Builds each token now, so a missing or cyclic one fails in a test, not in the visit. */
    validate = (keys: readonly Token<unknown>[]) => {
        keys.forEach((key) => this.get(key));
        return this;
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
