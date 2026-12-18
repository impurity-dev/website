/** What a command's argument check gives back: the arguments, or why they are refused. */
export const ok = (args: string[]) => ({ ok: true as const, args });
export const fail = (error: string) => ({ ok: false as const, error });

/** Split `-a` style flags from the rest. */
export const flags = (args: string[]) => ({
    flags: args.filter((a) => a.startsWith('-')).join(''),
    rest: args.filter((a) => !a.startsWith('-'))
});
