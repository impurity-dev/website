import { DESTINATIONS } from '$lib/content/locations';

/** A destination being reached for, and how surely (0..1). */
export type Aim = { to: string; strength: number };

/** How sure the first letter of a destination already is; the rest of the name adds the remainder. */
const FIRST_LETTER = 0.4;

/**
 * What a half-typed command is reaching for: `cd` plus the start of exactly one
 * destination's name. Nothing for where you already are.
 */
export const aimFor = (line: string, cwd: string): Aim | undefined => {
	const typed = /^\s*cd\s+(?:~\/|\.\/|\/)?([a-z]+)\/?\s*$/i.exec(line)?.[1].toLowerCase();
	if (!typed) return undefined;
	const matches = DESTINATIONS.filter(({ id }) => id.startsWith(typed));
	if (matches.length !== 1 || matches[0].id === cwd) return undefined;
	const [{ id }] = matches;
	return { to: id, strength: FIRST_LETTER + (1 - FIRST_LETTER) * (typed.length / id.length) };
};
