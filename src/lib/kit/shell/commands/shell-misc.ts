/** The commands about the shell itself: sudo man close open history. */
import type { Command } from '#lib/kit/shell/session';
import { elevate, NOT_GRANTED } from './sudo';
import { fail, ok } from '#lib/kit/shell/result';
import { MAN } from './shell-man';
import type { ShellContext } from '#lib/kit/shell/shell-context';

export type SudoCommandProps = {
    ctx: ShellContext;
    /** The whole set, filled after this is made: `sudo` finds the command it runs there. */
    commands: Readonly<Record<string, Command>>;
};

/** `sudo` runs another of the shell's commands with the grant; it needs the whole set to find it. */
export class SudoCommand implements Command {
    readonly desc = 'run a command as root: sudo <command>';

    constructor(private readonly props: SudoCommandProps) {}

    parse = (args: string[]) => {
        const { name } = elevate(['sudo', ...args].join(' '));
        if (!name) return fail('usage: sudo <command>');
        if (!Object.hasOwn(this.props.commands, name) || name === 'sudo') return fail(`sudo: ${name}: command not found`);
        return ok(args);
    };

    run = (args: string[]) => {
        const { ctx, commands } = this.props;
        if (!ctx.sudoer()) {
            ctx.terminal.error(NOT_GRANTED.error);
            ctx.terminal.print(NOT_GRANTED.hint);
            return;
        }
        const { name, args: rest } = elevate(['sudo', ...args].join(' '));
        const command = commands[name];
        const parsed = command.parse(rest);
        if (!parsed.ok) return ctx.terminal.error(parsed.error);
        ctx.asRoot = true;
        try {
            command.run(rest);
        } finally {
            ctx.asRoot = false;
        }
    };
}

export const createMiscCommands = (ctx: ShellContext): Record<string, Command> => {
    const { terminal, host, find, at } = ctx;
    return {
        man: {
            desc: 'how a command works: man <command>',
            parse: (args) => {
                if (args.length !== 1) return fail('usage: man <command>');
                return Object.hasOwn(MAN, args[0]) ? ok(args) : fail(`man: no entry for ${args[0]}`);
            },
            run: ([name]) => MAN[name].forEach((line) => terminal.print(line))
        },
        ...(host.log && {
            close: {
                desc: 'fold the terminal log away (the prompt stays): open brings it back',
                parse: (args: string[]) => (args.length ? fail('usage: close') : ok(args)),
                run: () => host.log!(false)
            }
        }),
        open: {
            desc: 'open the terminal log, or follow a link: open [file]',
            parse: (args) => {
                if (!args.length && host.log) return ok(args);
                if (args.length !== 1) return fail('usage: open [file]');
                const node = find(at(args[0]));
                if (!node) return fail(`open: ${args[0]}: no such file`);
                return node.kind === 'file' && node.href ? ok(args) : fail(`open: ${args[0]}: not a link`);
            },
            run: ([arg]) => {
                if (arg === undefined) return host.log!(true);
                const node = find(at(arg));
                if (node?.kind !== 'file' || !node.href) return;
                terminal.print(`opening ${node.href} ...`);
                host.open(node.href);
            }
        },
        history: {
            desc: 'what you have typed',
            parse: ok,
            run: () => host.history.forEach((line, i) => terminal.print(`${String(i + 1).padStart(4)}  ${line}`))
        }
    };
};
