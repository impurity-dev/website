/**
 * Property tests (docs/features/testing.md, "Properties"): one config for all of them, so no test
 * sets its own runs or seed. A predicate returns nothing and uses `expect`.
 *
 * A failure prints the seed and the path of the shrunk case; replay it with
 * `PROPERTY_SEED=<seed> pnpm vitest --run <file>`. CI sets a new seed each run and prints it.
 */
import { it } from 'vitest';
import * as fc from 'fast-check';
import { INTEGRATION } from './integration';

export { fc };

/** Runs of a unit property (it must finish in about 2 s) and of an `integration` one. */
export const RUNS = { unit: 100, integration: 2000 } as const;

/** Fixed locally so a green test stays green; CI sets it to something new on every run. */
export const PROPERTY_SEED = Number(process.env.PROPERTY_SEED ?? 20261217);

type Arbitraries = [fc.Arbitrary<unknown>, ...fc.Arbitrary<unknown>[]];
type Values<A extends Arbitraries> = {
    [K in keyof A]: A[K] extends fc.Arbitrary<infer T> ? T : never;
};

const check = async <A extends Arbitraries>(runs: number, arbitraries: A, predicate: (...values: Values<A>) => void | Promise<void>) => {
    try {
        const run = async (...values: Values<A>) => {
            await predicate(...values);
        };
        // the arbitraries arrive as a list: fast-check types a call, not a spread
        const make = fc.property as (...parts: unknown[]) => never;
        await fc.assert(make(...arbitraries, run), { numRuns: runs, seed: PROPERTY_SEED });
    } catch (error) {
        if (error instanceof Error) error.message += `\n\nreplay: PROPERTY_SEED=${PROPERTY_SEED} pnpm vitest --run <this file>`;
        throw error;
    }
};

/** A unit property: 100 generated cases. */
export const property = <A extends Arbitraries>(name: string, arbitraries: A, predicate: (...values: Values<A>) => void | Promise<void>) =>
    it(name, () => check(RUNS.unit, arbitraries, predicate));

/** A slow property: 2000 cases, registered only under `pnpm test:integration`. */
export const propertyIntegration = <A extends Arbitraries>(name: string, arbitraries: A, predicate: (...values: Values<A>) => void | Promise<void>) => {
    if (INTEGRATION) it(name, { timeout: 120_000 }, () => check(RUNS.integration, arbitraries, predicate));
};

/** A line of text a visitor might type: words, flags, paths, quotes, control marks, emoji. */
export const commandLine = fc.oneof(
    fc.string({ maxLength: 40 }),
    fc.array(fc.stringMatching(/^[a-z./~*'"$:\-0-9]{0,12}$/), { maxLength: 5 }).map((w) => w.join(' ')),
    fc.string({ unit: 'binary', maxLength: 20 })
);

/** A path that may or may not exist: slashes, dots, `..`, names. */
export const anyPath = fc
    .array(fc.oneof(fc.constantFrom('..', '.', '~', 'skills', 'experience', 'about', 'x'), fc.stringMatching(/^[a-z0-9._-]{1,8}$/)), {
        maxLength: 5
    })
    .map((parts) => parts.join('/'));
