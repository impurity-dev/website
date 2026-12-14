/**
 * Whether the page hands its experience to browser tests (`window.__experience`): on only in a
 * build made with `--mode test` (`.env.test`), off everywhere else. Read at build time
 * (`vite.config.ts`).
 */
export const E2E: boolean = __E2E__;
