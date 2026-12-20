/**
 * `sudo`, as the visitor holds it: a just-in-time grant of root, turned in for at FOUR NINES' counter
 * and carried in the power glove. Shared by the shell (the city's `ps` and `kill`) and the
 * opening (the chase's husks), so both speak the same words. Pure.
 */

/** The grant: what it lets you run as root, and the access request it was approved under. */
export const GRANT = {
    scope: ['ps', 'kill', 'pkill', 'killall'],
    request: 11408
} as const;

/** The commands the noodle stall and the espresso bar teach, kept for the rest of the visit. */
export const LEARNED = ['pstree', 'top'] as const;
export type Learnable = (typeof LEARNED)[number];

/** A line with any leading `sudo` (and its flags) taken off: whether it asked for root, and the rest. */
export type Elevated = { root: boolean; name: string; args: string[] };

export const elevate = (line: string): Elevated => {
    const words = line.trim().split(/\s+/).filter(Boolean);
    if (words[0]?.toLowerCase() !== 'sudo') return { root: false, name: words[0] ?? '', args: words.slice(1) };
    const rest = words.slice(1);
    // sudo's own flags (`-s`, `-E`...) come before the command
    while (rest[0]?.startsWith('-')) rest.shift();
    return { root: true, name: rest[0] ?? '', args: rest.slice(1) };
};

/** A command run without the root it needs, as Linux refuses it, and the way to ask. */
export const denied = (name: string, target: string) => ({
    error: `${name}: (${target}) - Operation not permitted`,
    hint: `(try: sudo ${name} ${target})`
});

/** sudo used before it has been granted. */
export const NOT_GRANTED = {
    error: 'visitor is not in the sudoers file.',
    hint: "(FOUR NINES' counter takes tickets for access)"
};

/** What sudo says when asked to touch what watches. */
export const notInSudoers = (target: string) => `sudo: ${target} is not in the sudoers file. This incident will be reported.`;

/** The grant's window has closed: it re-authenticates before it will act again. */
export const reauth = (seconds: number) => `sudo: JIT window closed. re-authenticating ... ${Math.max(1, Math.ceil(seconds))}s`;
