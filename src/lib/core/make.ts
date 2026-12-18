import { token } from '#lib/core/scope';

/**
 * Makes a part of a class it is handed: `make(Beam, { scene })`. A class that builds parts asks
 * for one of these instead of writing `new`, so a test can hand in a maker that records or fakes.
 */
export type Make = <Args extends unknown[], Part>(Class: new (...args: Args) => Part, ...args: Args) => Part;

/** The maker the game uses: it only calls `new`. */
// eslint-disable-next-line no-restricted-syntax -- a factory: it makes the parts others ask for
export const construct: Make = (Class, ...args) => new Class(...args);

export const MAKE = token<Make>('make');
