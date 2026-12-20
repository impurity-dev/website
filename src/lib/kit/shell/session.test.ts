import { describe, expect, it, vi } from 'vitest';
import { Confirm } from '#lib/kit/shell/commands/confirm';
import { TerminalSession, type Command, type Terminal } from './session';

const createTerminal = (): Terminal => ({
    print: vi.fn(),
    error: vi.fn(),
    input: vi.fn(),
    clear: vi.fn()
});

const command = (overrides: Partial<Command> = {}): Command => ({
    desc: 'test',
    parse: vi.fn((args: string[]) => ({ ok: true as const, args })),
    run: vi.fn(),
    ...overrides
});

describe('TerminalManager.exec', () => {
    it('parses then runs a known command with its arguments', async () => {
        const terminal = createTerminal();
        const echo = command();
        const manager = new TerminalSession({ terminal, commands: { echo } });

        await manager.exec('echo hello world');

        expect(echo.parse).toHaveBeenCalledWith(['hello', 'world']);
        expect(echo.run).toHaveBeenCalledWith(['hello', 'world']);
        expect(terminal.error).not.toHaveBeenCalled();
    });

    it('trims and splits on any run of whitespace', async () => {
        const terminal = createTerminal();
        const cd = command();
        const manager = new TerminalSession({ terminal, commands: { cd } });

        await manager.exec('   cd \t  projects   ');

        expect(cd.run).toHaveBeenCalledWith(['projects']);
    });

    it('reports unknown commands', async () => {
        const terminal = createTerminal();
        const manager = new TerminalSession({ terminal, commands: {} });

        await manager.exec('rm -rf /');

        expect(terminal.error).toHaveBeenCalledWith('rm: command not found');
    });

    it.each(['toString', 'constructor', '__proto__'])('does not resolve "%s" through the prototype chain', async (name) => {
        const terminal = createTerminal();
        const manager = new TerminalSession({ terminal, commands: {} });

        await manager.exec(name);

        expect(terminal.error).toHaveBeenCalledWith(`${name}: command not found`);
    });

    it('reports parse errors and does not run the command', async () => {
        const terminal = createTerminal();
        const cd = command({ parse: () => ({ ok: false, error: 'invalid destination' }) });
        const manager = new TerminalSession({ terminal, commands: { cd } });

        await manager.exec('cd');

        expect(terminal.error).toHaveBeenCalledWith('invalid destination');
        expect(cd.run).not.toHaveBeenCalled();
    });

    it('passes the raw arguments to run, not the parsed ones', async () => {
        const terminal = createTerminal();
        const echo = command({ parse: () => ({ ok: true, args: [] }) });
        const manager = new TerminalSession({ terminal, commands: { echo } });

        await manager.exec('echo keep me');

        expect(echo.run).toHaveBeenCalledWith(['keep', 'me']);
    });
});

describe('a question put to the visitor', () => {
    const setup = () => {
        const terminal: Terminal = {
            print: vi.fn(),
            error: vi.fn(),
            input: vi.fn(),
            clear: vi.fn()
        };
        const confirm = new Confirm();
        const echo = {
            desc: '',
            parse: (a: string[]) => ({ ok: true as const, args: a }),
            run: vi.fn()
        };
        const manager = new TerminalSession({ terminal, commands: { echo }, confirm });
        const yes = vi.fn();
        return { terminal, confirm, manager, yes, echo };
    };

    it('is answered by the next line: y or yes goes ahead, once', async () => {
        for (const word of ['y', 'Y', ' yes ']) {
            const { terminal, confirm, manager, yes } = setup();
            confirm.ask(terminal, 'go?', yes);
            expect(confirm.open).toBe(true);
            expect(terminal.print).toHaveBeenCalledWith('go? [y/N]');
            await manager.exec(word);
            expect(yes).toHaveBeenCalledOnce();
            expect(confirm.open).toBe(false);
            await manager.exec(word);
            expect(yes).toHaveBeenCalledOnce();
        }
    });

    it('is dropped by n, no or anything else, and anything else is run as the command it is', async () => {
        for (const word of ['n', 'no']) {
            const { terminal, confirm, manager, yes, echo } = setup();
            confirm.ask(terminal, 'go?', yes);
            await manager.exec(word);
            expect(yes).not.toHaveBeenCalled();
            expect(terminal.print).toHaveBeenLastCalledWith('cancelled.');
            expect(echo.run).not.toHaveBeenCalled();
        }
        const { terminal, confirm, manager, yes, echo } = setup();
        confirm.ask(terminal, 'go?', yes);
        await manager.exec('echo hi');
        expect(yes).not.toHaveBeenCalled();
        expect(terminal.print).toHaveBeenCalledWith('cancelled.');
        expect(echo.run).toHaveBeenCalled();
    });

    it('does nothing to a line when no question is open', async () => {
        const { terminal, manager } = setup();
        await manager.exec('y');
        expect(terminal.error).toHaveBeenCalledWith('y: command not found');
    });
});
