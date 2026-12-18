/**
 * What a half-typed line is about, so that the head can turn to it before the line is sent: a
 * file or directory being named, or somewhere being walked to. The surer the typing, the further
 * the head has come round.
 */
import { childPath, lookup, OWNER_HOME, realmOf, resolvePath } from '#lib/content/fs';
import { HUB_ID } from '#lib/content/locations';

export type Facing = {
    /** A path, a destination or the name of a landmark: whatever the world can find. */
    what: string;
    strength: number;
};

/** How sure the first letter already is; the rest of the name adds the remainder. */
const FIRST = 0.4;

const PATHS = ['cd', 'cat', 'ls', 'open', 'tree'];
const WALKS = ['go', 'run', 'walk', 'look'];

const sure = (typed: number, whole: number) => FIRST + (1 - FIRST) * Math.min(1, typed / whole);

export const facingFor = (line: string, { cwd, dir, places }: { cwd: string; dir: string; places: readonly string[] }): Facing | undefined => {
    const found = /^\s*([a-z]+)\s+(\S+)\s*$/i.exec(line);
    if (!found) return undefined;
    const [, verb, word] = found;

    if (WALKS.includes(verb)) {
        const typed = word.toLowerCase();
        const exact = places.find((name) => name === typed);
        const matches = exact ? [exact] : places.filter((name) => name.startsWith(typed));
        if (matches.length !== 1) return undefined;
        return { what: matches[0], strength: sure(typed.length, matches[0].length) };
    }
    if (!PATHS.includes(verb)) return undefined;

    const slash = word.replace(/\/$/, '').lastIndexOf('/');
    const folder = resolvePath(dir, slash < 0 ? '.' : word.slice(0, slash + 1));
    const partial = word.replace(/\/$/, '').slice(slash + 1);
    const node = lookup(folder);
    if (!partial || partial === '.' || partial === '..' || partial === '~' || node?.kind !== 'dir') return undefined;
    // a hidden name begins with its dot, so nothing hidden is found until the dot is typed
    const exact = node.children.find((c) => c.name === partial);
    const matches = exact ? [exact] : node.children.filter((c) => c.name.startsWith(partial));
    if (matches.length !== 1) return undefined;
    const path = childPath(folder, matches[0].name);
    const strength = sure(partial.length, matches[0].name.length);
    // from outside, a place is its door (a section of the owner's home); and there is no turning
    // to where you already are
    if (folder === OWNER_HOME && matches[0].kind === 'dir') {
        const realm = realmOf(path);
        return realm === cwd || cwd !== HUB_ID ? undefined : { what: realm, strength };
    }
    return { what: path, strength };
};
