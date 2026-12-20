import type { Confirm } from '#lib/kit/shell/commands/confirm';

export type Line = {
    id: number;
    type: 'input' | 'stdout' | 'stderr';
    text: string;
};

export type Terminal = {
    print: (l: string) => void;
    error: (l: string) => void;
    input: (l: string) => void;
    clear: () => void;
};

export type Command = {
    desc: string;
    run: (args: string[]) => void;
    parse: (args: string[]) => { ok: true; args: string[] } | { ok: false; error: string };
};

export type TerminalSessionProps = {
    terminal: Terminal;
    commands: Record<string, Command>;
    /** Where a command's question to the visitor is answered; the same one the commands ask. */
    confirm?: Confirm;
};

export class TerminalSession {
    private readonly terminal: Terminal;
    private readonly commands: Record<string, Command>;
    private readonly confirm: Confirm | undefined;

    constructor(props: TerminalSessionProps) {
        const { terminal, commands, confirm } = props;
        this.terminal = terminal;
        this.commands = commands;
        this.confirm = confirm;
    }

    exec = async (input: string) => {
        // a question is waiting: this line answers it, or, if it is not an answer, is run as usual
        const answered = this.confirm?.answer(input);
        if (answered === 'yes') return;
        if (answered) this.terminal.print('cancelled.');
        if (answered === 'no') return;
        const [name, ...args] = input.trim().split(/\s+/);
        const command = Object.hasOwn(this.commands, name) ? this.commands[name] : undefined;
        if (!command) {
            this.terminal.error(`${name}: command not found`);
            return;
        }
        const parsed = command.parse(args);
        if (!parsed.ok) {
            this.terminal.error(parsed.error);
            return;
        }
        command.run(args);
    };
}
