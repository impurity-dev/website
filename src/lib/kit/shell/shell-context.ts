/**
 * What every shell command shares: the terminal, where you are, the host (the world's side) and
 * the small readers the commands lean on. The commands are in `shell-nav.ts` (the file system),
 * `shell-proc.ts` (processes) and `shell-misc.ts` (sudo, man, open, history).
 */
import { FS, glob, lookup, parentPath, resolvePath, sectionPath, walk, type FsDir, type FsNode } from '#lib/content/fs';
import type { Terminal } from './session';
import type { NavigationState } from '#lib/kit/shell/commands/commands';
import type { Learnable } from '#lib/kit/shell/commands/sudo';

/** A numbered set of things that can be taken down for a while (`Outages` is one). */
export type Takedowns = {
    /** Seconds each has left down (0 = up). */
    status: () => readonly number[];
    /** Take number `i` down; false if there is none or it already is. */
    kill: (i: number) => boolean;
};

/** What the shell can see of, and do to, the running system and the world around it. */
export type SystemHost = {
    /** Take the view to a directory in the current place, opening a file if one is read. */
    show: (dir: string, file?: string) => void;
    /** Make whatever stands for these paths light up. */
    ping: (paths: string[]) => void;
    /** Files of the place the visitor is in have been read. */
    read?: (paths: string[]) => void;
    /** Processes of the world's own that are running now: what `ps` lists first. */
    readonly processes?: readonly { pid: number; name: string; state: string }[];
    /** The Watcher's drones: seconds each has left on the ground (0 = flying), and take one down. */
    drones: Takedowns;
    /** The services, in destination order: seconds each has left down (0 = serving), and take one down. */
    services: Takedowns;
    /** What the services are called, in the same order. */
    serviceNames: readonly string[];
    /** Seconds until a stopped drone or service is back. */
    restartSeconds: { drone: number; service: number };
    /** What the Watcher is doing, in a word. */
    readonly watching: string;
    /** Something loud happened: the Watcher may come to look. */
    provoke: () => void;
    /** Whether sudo has been granted yet (FOUR NINES' counter, in the opening). None: it always has. */
    readonly sudoer?: boolean;
    /** Whether a command the street's stall or bar teaches is known yet. None: all are. */
    knows?: (name: Learnable) => boolean;
    open: (href: string) => void;
    /** Show the terminal's log, or fold it away; the prompt always stays. */
    log?: (shown: boolean) => void;
    readonly history: readonly string[];
    /**
     * Ways out of this terminal into the other version, by `cd ~/resume` (the plain page) and
     * `cd ~/hack` (the interactive one). Each asks first. A way that is missing is the version
     * you are already in.
     */
    leave?: Partial<Record<Exit, () => void>>;
    /**
     * Whether a path may not be read yet (the owner's home, until the opening is over): the
     * shell says so as Linux does, `Permission denied`. None: everything may be read.
     */
    denied?: (path: string) => boolean;
    /**
     * The machine the city runs on has paths of its own (`/etc`, `/mnt`, `/dev`, `/var`), apart
     * from the résumé's: `ls` and `cat` ask it about those.
     */
    hub?: {
        owns: (path: string) => boolean;
        exec: (name: 'ls' | 'cat', path: string, long?: boolean) => { lines: string[]; error?: string; said: string[] } | undefined;
    };
};

/** The two versions, as places `cd` can go from home. */
export type Exit = 'resume' | 'hack';
const EXIT_PATH = /^~\/(resume|hack)\/?$/;
export const exitOf = (arg: string | undefined) => EXIT_PATH.exec(arg ?? '')?.[1] as Exit | undefined;

export const WATCHER_PID = 1;
export const DRONE_PID = 101;
export const SERVICE_PID = 201;
/** Your own processes: the shell you type in, the glove, the command running. */
export const OWN_PID = 7001;

export type ShellContextProps = {
    terminal: Terminal;
    navigate: (move: { from: string; to: string }) => void;
    state: NavigationState;
    host: SystemHost;
    root?: FsDir;
};

export class ShellContext {
    readonly terminal: Terminal;
    readonly navigate: (move: { from: string; to: string }) => void;
    readonly state: NavigationState;
    readonly host: SystemHost;
    readonly root: FsDir;
    /** Whether the command now running was asked for with sudo. */
    asRoot = false;

    constructor(props: ShellContextProps) {
        this.terminal = props.terminal;
        this.navigate = props.navigate;
        this.state = props.state;
        this.host = props.host;
        this.root = props.root ?? FS;
    }

    readonly at = (input: string) => resolvePath(this.state.dir, input);
    readonly find = (path: string) => lookup(path, this.root);
    /** The paths an argument names: itself, or whatever its stars match. */
    readonly expand = (input: string) => (input.includes('*') ? glob(this.at(input), this.root) : [this.at(input)]);

    /** `name/` for directories, with anything worth knowing beside it. */
    readonly entry = (node: FsNode, path: string) => {
        const name = node.kind === 'dir' ? `${node.name}/` : node.name;
        if (node.kind !== 'dir' || !node.note) return name;
        const here = path === sectionPath(this.state.cwd) ? ' <' : '';
        return `${name.padEnd(24)} ${node.note}${here}`;
    };

    /** Where `cd` would go: the path it names (no section by its bare name: full paths, owner 2026-12-05), or home. */
    readonly destination = (input: string | undefined) => this.at(input ?? '~');

    /** Whether `path` may not be read yet. */
    readonly shut = (path: string) => this.host.denied?.(path) ?? false;
    /** What is under `path` to walk, leaving out what may not be read (and saying so). */
    readonly walkable = (from: string, all: boolean, said: (path: string) => void) => {
        const out = walk(from, all, this.root).filter(({ path }) => !this.shut(path));
        const closed = walk(from, true, this.root).find(({ path }) => this.shut(path) && !this.shut(parentPath(path)));
        if (closed) said(closed.path);
        return out;
    };

    /** Ask the machine the city runs on about one of its own paths. */
    readonly machine = (name: 'ls' | 'cat', path: string, long = false) => {
        const reply = this.host.hub?.exec(name, path, long);
        if (!reply) return this.terminal.error(`${name}: not now`);
        reply.lines.forEach((line) => this.terminal.print(line));
        if (reply.error) this.terminal.error(reply.error);
        reply.said.forEach((line) => this.terminal.print(line));
    };

    /** Whether sudo may be used here and now. */
    readonly sudoer = () => this.host.sudoer ?? true;
}
