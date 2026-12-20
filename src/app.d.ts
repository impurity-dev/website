// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
    /** Set at build time from `ADMIN` in `.env` (`vite.config.ts`). */
    const __ADMIN__: boolean;
    /** Set at build time from `E2E` in `.env.test` (`vite.config.ts`). */
    const __E2E__: boolean;
    interface Window {
        /** Only in a test build (`core/runtime/e2e.ts`). */
        __game?: import('./lib/app/game/game').Game;
        /** Every node of the admin map: what a jump spec walks. */
        __destinations?: readonly import('#lib/app/admin/destinations').Destination[];
    }
    namespace App {
        // interface Error {}
        // interface Locals {}
        // interface PageData {}
        // interface PageState {}
        // interface Platform {}
    }
}

export {};
