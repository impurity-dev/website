import { OWNER_HOME, resolvePath } from '#lib/content/fs';
import { DESTINATIONS } from '#lib/content/locations';

/** A destination being reached for, and how surely (0..1). */
export type Aim = { to: string; strength: number };

/** How sure the first letter of a destination already is; the rest of the name adds the remainder. */
const FIRST_LETTER = 0.4;

/**
 * What a half-typed command is reaching for: `cd` plus a path into the owner's home that
 * begins exactly one destination's name (`cd /home/tyler/sk`, or `cd sk` from his home).
 * Nothing for where you already are.
 */
export const aimFor = (line: string, cwd: string, dir = '/'): Aim | undefined => {
    const word = /^\s*cd\s+(\S+)\s*$/i.exec(line)?.[1];
    if (!word) return undefined;
    const trimmed = word.replace(/\/$/, '');
    const slash = trimmed.lastIndexOf('/');
    const folder = resolvePath(dir, slash < 0 ? '.' : trimmed.slice(0, slash + 1) || '/');
    const typed = trimmed.slice(slash + 1).toLowerCase();
    if (folder !== OWNER_HOME || !typed) return undefined;
    const matches = DESTINATIONS.filter(({ id }) => id.startsWith(typed));
    if (matches.length !== 1 || matches[0].id === cwd) return undefined;
    const [{ id }] = matches;
    return { to: id, strength: FIRST_LETTER + (1 - FIRST_LETTER) * (typed.length / id.length) };
};
