export type ShellCommands = {
    /** Run this as though the visitor typed it. Handled by the terminal. */
    'shell.run': { command: string };
};

export type ShellEvents = {
    /** The destination being typed, if any, and how surely (0..1). */
    'shell.aimed': { to: string | undefined; strength: number };
    /** The directory being looked at, and a file being read there. */
    'shell.viewed': { dir: string; file: string | undefined };
    /** What the line being typed is about, if anything: the head turns to it. */
    'shell.facing': { what: string | undefined; strength: number };
    /** Whether a line is being typed (something is in the prompt): nothing is said over it. */
    'shell.typing': { typing: boolean };
    /** A line was run, as though typed: any word at all (the first walk lets go of its stops by it). */
    'shell.typed': { line: string };
    /** Files of the place the visitor is in have been read. */
    'shell.read': { paths: string[] };
    /** The shell picked these paths out. */
    'shell.pinged': { paths: string[] };
};
