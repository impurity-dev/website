import { describe, expect, it, vi } from 'vitest';
import { TerminalManager, type Command, type Terminal } from './terminal';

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
		const manager = new TerminalManager({ terminal, commands: { echo } });

		await manager.exec('echo hello world');

		expect(echo.parse).toHaveBeenCalledWith(['hello', 'world']);
		expect(echo.run).toHaveBeenCalledWith(['hello', 'world']);
		expect(terminal.error).not.toHaveBeenCalled();
	});

	it('trims and splits on any run of whitespace', async () => {
		const terminal = createTerminal();
		const cd = command();
		const manager = new TerminalManager({ terminal, commands: { cd } });

		await manager.exec('   cd \t  projects   ');

		expect(cd.run).toHaveBeenCalledWith(['projects']);
	});

	it('reports unknown commands', async () => {
		const terminal = createTerminal();
		const manager = new TerminalManager({ terminal, commands: {} });

		await manager.exec('rm -rf /');

		expect(terminal.error).toHaveBeenCalledWith('rm: command not found');
	});

	it.each(['toString', 'constructor', '__proto__'])(
		'does not resolve "%s" through the prototype chain',
		async (name) => {
			const terminal = createTerminal();
			const manager = new TerminalManager({ terminal, commands: {} });

			await manager.exec(name);

			expect(terminal.error).toHaveBeenCalledWith(`${name}: command not found`);
		}
	);

	it('reports parse errors and does not run the command', async () => {
		const terminal = createTerminal();
		const cd = command({ parse: () => ({ ok: false, error: 'invalid destination' }) });
		const manager = new TerminalManager({ terminal, commands: { cd } });

		await manager.exec('cd');

		expect(terminal.error).toHaveBeenCalledWith('invalid destination');
		expect(cd.run).not.toHaveBeenCalled();
	});

	it('passes the raw arguments to run, not the parsed ones', async () => {
		const terminal = createTerminal();
		const echo = command({ parse: () => ({ ok: true, args: [] }) });
		const manager = new TerminalManager({ terminal, commands: { echo } });

		await manager.exec('echo keep me');

		expect(echo.run).toHaveBeenCalledWith(['keep', 'me']);
	});
});
