/** What the prompt can suggest while a line is being typed. */
export type Hint = {
    /** The rest of the line, shown faintly after the cursor and taken with Tab or →. */
    ghost: string;
    /** What the command does. */
    about: string | undefined;
    /** Other ways the word being typed could go. */
    options: string[];
};

export type HintSource = {
    /** Every command and what it does. */
    commands: Record<string, { desc: string }>;
    /** Completes paths, as Tab does. */
    complete: (line: string) => { line: string; options: string[] };
    /** Words a command expects that are not paths, e.g. theme names. */
    words?: Record<string, () => readonly string[]>;
    /** Shown faintly while nothing is typed. */
    idle?: string;
};

/** Most choices listed at once. */
const SHOWN = 8;

export const hintFor = (line: string, { commands, complete, words, idle = '' }: HintSource): Hint => {
    if (!line.trim()) return { ghost: line ? '' : idle, about: undefined, options: [] };
    const [name] = line.trimStart().split(/\s+/);
    const typingName = !/\s/.test(line.trimStart());
    const command = Object.hasOwn(commands, name) ? commands[name] : undefined;

    if (typingName) {
        const matches = Object.keys(commands).filter((c) => c.startsWith(name));
        // the command itself if it is complete, else the first it could become
        const best = command ? name : matches[0];
        return {
            ghost: best ? best.slice(name.length) : '',
            about: best ? commands[best].desc : 'no such command (try help)',
            options: matches.length > 1 ? matches.slice(0, SHOWN) : []
        };
    }
    if (!command) return { ghost: '', about: 'no such command (try help)', options: [] };

    const word = line.slice(line.lastIndexOf(' ') + 1);
    let matches: string[];
    let ghost: string;
    if (words?.[name]) {
        matches = words[name]().filter((w) => w.startsWith(word) && w !== word);
        ghost = word && matches.length ? matches[0].slice(word.length) : '';
    } else {
        const done = complete(line);
        ghost = done.line.startsWith(line) ? done.line.slice(line.length) : '';
        matches = done.options;
    }
    return { ghost, about: command.desc, options: matches.slice(0, SHOWN) };
};

/** The words that never lock anything, whatever place is being explored. */
export const ALWAYS = ['help', 'skip', 'ghost', 'blackout', 'resume', 'man'] as const;

/**
 * The commands on offer now: all of them, or while a place is explored (its machine publishes the
 * words it answers to) only those, with the ones that never lock.
 */
export const availableCommands = <T>(commands: Readonly<Record<string, T>>, words: readonly string[] | undefined): Record<string, T> => {
    if (!words) return { ...commands };
    const allowed = new Set<string>([...words, ...ALWAYS]);
    return Object.fromEntries(Object.entries(commands).filter(([name]) => allowed.has(name)));
};

/** A line completed by Tab: the whole line now, and the choices when there are several. */
export type Completion = { line: string; options: string[] };

export type PromptHelpProps = HintSourceBase;
type HintSourceBase = Pick<HintSource, 'commands' | 'words' | 'idle'>;

/** What the prompt asks of its screen as a line is typed: how Tab completes it, and what is suggested. */
export abstract class PromptHelp {
    constructor(protected readonly props: PromptHelpProps) {}

    /** The paths a partial word could be, as Tab takes it. */
    protected abstract paths(partial: string): Completion;

    /** Tab on a half-typed line. */
    complete(line: string): Completion {
        return this.paths(line);
    }

    /** What to suggest for what has been typed. */
    hint(line: string): Hint {
        return hintFor(line, { ...this.props, complete: (partial) => this.paths(partial) });
    }
}
