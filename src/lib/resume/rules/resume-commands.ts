/**
 * The plain résumé's shell: the same file system and the same exploring commands as the
 * interactive world, where `cd` and `cat` move the page, plus the controls of the live
 * simulations.
 */
import { OWNER_HOME } from '#lib/content/fs';
import { createFsCommands } from '#lib/kit/shell';
import type { NavigationState } from '#lib/kit/shell';
import type { Command, Terminal } from '#lib/kit/shell';
import { findTheme, THEMES, type TerminalTheme } from '#lib/kit/shell';
import { createLabCommands, type Lab } from './lab';
import { ok } from '#lib/kit/shell';

export type ResumeHost = {
    show: (dir: string, file?: string) => void;
    ping: (paths: string[]) => void;
    readonly history: readonly string[];
    readonly theme: TerminalTheme;
    setTheme: (theme: TerminalTheme) => void;
    reveal: () => void;
    /** Show the terminal's log, or fold it away. */
    log: (shown: boolean) => void;
    print: () => void;
    /** A link in a new tab. */
    open: (href: string) => void;
    hack: () => void;
    /** Go back to the landing page, where the version is chosen. */
    landing: () => void;
    /** Ask the visitor to confirm something before it is done. */
    confirm: (question: string, yes: () => void) => void;
};

export const WELCOME = [
    'this page is a file system: ls, cd experience, cat */highlights.log, grep kafka /',
    "two live systems to break: scenario region-partition, kill broker-e1, status, trace. 'help' for all."
];

/** Exploring commands that mean the same on a page as in the world. */
const SHARED = ['pwd', 'ls', 'cd', 'cat', 'tree', 'find', 'grep', 'open', 'close', 'history'] as const;

/** The page has no drones or services of its own to take down. */
const NO_OUTAGES = { status: () => [], kill: () => false };

export const createResumeCommands = (terminal: Terminal, state: NavigationState, lab: Lab, host: ResumeHost): Record<string, Command> => {
    /** The way back to the interactive version: `hack`, and `cd ~/hack`. It asks first. */
    const leaveForGame = () => host.confirm('leave this page for the interactive terminal version?', host.hack);
    /** The way back to the landing page: `cd ..` from the page's top directory. It asks first. */
    const leaveForLanding = () =>
        host.confirm('leave this page for the landing page?', () => {
            terminal.print('back to the landing page ...');
            host.landing();
        });
    const files = createFsCommands(terminal, () => {}, state, {
        show: host.show,
        ping: host.ping,
        get history() {
            return host.history;
        },
        log: host.log,
        open: host.open,
        // the world's processes; here `ps` and `kill` act on the simulations instead
        drones: NO_OUTAGES,
        services: NO_OUTAGES,
        serviceNames: [],
        restartSeconds: { drone: 0, service: 0 },
        watching: '',
        provoke: () => {},
        leave: { hack: leaveForGame }
    });
    /** `cd ..` from the page's own directory (the owner's home) leaves the page; elsewhere it is `cd`. */
    const leavesPage = (args: string[]) => args.length === 1 && /^\.\.\/?$/.test(args[0]) && state.dir === OWNER_HOME;
    const cd: Command = {
        ...files.cd,
        parse: (args) => (leavesPage(args) ? ok(args) : files.cd.parse(args)),
        run: (args) => (leavesPage(args) ? leaveForLanding() : files.cd.run(args))
    };
    const simple = (desc: string, run: () => void): Command => ({ desc, parse: ok, run });

    const commands: Record<string, Command> = {
        help: simple('list commands', () => {
            for (const [name, { desc }] of Object.entries(commands)) terminal.print(`${name.padEnd(11)} ${desc}`);
        }),
        ...Object.fromEntries(SHARED.map((name) => [name, files[name]])),
        cd,
        ...createLabCommands(terminal, lab, host.reveal),
        theme: {
            desc: 'change colours: theme [name]',
            parse: (args) => (args.length > 1 || (args[0] && !findTheme(args[0])) ? { ok: false, error: "theme: unknown theme (try 'theme')" } : ok(args)),
            run: ([arg]) => {
                const next = findTheme(arg);
                if (next) {
                    host.setTheme(next);
                    terminal.print(`theme set to ${next.name}`);
                } else {
                    for (const { id, name } of THEMES) terminal.print(`${id.padEnd(21)} ${name}`);
                }
            }
        },
        whoami: simple('who you are here', () => terminal.print('guest')),
        clear: simple('clear the screen', () => terminal.clear()),
        print: simple('print this résumé, or save it as a PDF', host.print),
        hack: simple('open the interactive version (asks first): also cd ~/hack', leaveForGame)
    };
    return commands;
};
