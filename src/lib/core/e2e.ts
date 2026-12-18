/**
 * Whether the page hands its game to browser tests (`window.__game`): on only in a
 * build made with `--mode test` (`.env.test`), off everywhere else. Read at build time
 * (`vite.config.ts`).
 */
export const E2E: boolean = __E2E__;
