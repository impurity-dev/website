/** `P` with the keys that have a default now filled in: what a class reads as `this.props`. */
export type Resolved<P, D extends Partial<P>> = Omit<P, keyof D> & Required<Pick<P, keyof D & keyof P>>;

/**
 * The props a class was given, with its `DEFAULTS` under them: the one place a default lives.
 * A key given as `undefined` takes its default too. Keys with no default stay as given.
 */
export const withDefaults = <P extends object, D extends Partial<P>>(props: P, defaults: D): Resolved<P, D> => {
    const given = Object.fromEntries(Object.entries(props).filter(([, v]) => v !== undefined));
    return { ...defaults, ...given } as Resolved<P, D>;
};
