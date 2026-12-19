import { describe, it } from 'vitest';

/** True under `pnpm test:integration` (`INTEGRATION=1`): sweeps and long simulations run. */
export const INTEGRATION = process.env.INTEGRATION === '1';

/**
 * A sweep or long simulation (docs/features/testing.md). Registered only under
 * `pnpm test:integration`; in `pnpm test` it is never registered, so nothing shows as skipped.
 */
export function integration(name: string, fn: () => void | Promise<void>): void {
    if (INTEGRATION) it(name, { timeout: 120_000 }, fn);
}

/** A suite made only of `integration` tests: not registered in `pnpm test` (an empty one fails). */
export const describeIntegration: typeof describe = (INTEGRATION ? describe : () => {}) as typeof describe;
