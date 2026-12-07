import * as env from '$env/static/public';

/**
 * Whether the buttons that jump ahead (skip the break-in, skip to the city, skip a reward) are
 * drawn: on where `PUBLIC_SKIP_BUTTONS=true` is set (a local `.env`), off everywhere else. They
 * are for getting to a part quickly while building; the typed words (`skip`, `skip tutorial`,
 * `ghost`) work for everyone either way, and nothing is ever locked.
 */
export const SKIP_BUTTONS =
	(env as Record<string, string | undefined>).PUBLIC_SKIP_BUTTONS === 'true';
