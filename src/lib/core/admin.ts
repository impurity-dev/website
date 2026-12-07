/**
 * Whether the admin map is offered: on where `ADMIN=true` is set (a local `.env`), off everywhere
 * else. Read at build time (`vite.config.ts`).
 */
export const ADMIN: boolean = __ADMIN__;
