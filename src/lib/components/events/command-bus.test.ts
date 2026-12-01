import { describe, expect, it, vi } from 'vitest';
import { CommandBus } from './command-bus';

vi.mock('$lib/components/core/logging');

type TestCommands = { open: { id: string } };

describe('CommandBus', () => {
	it('gives a command to its handler', () => {
		const bus = new CommandBus<TestCommands>();
		const handler = vi.fn();
		bus.handle('open', handler);

		expect(bus.dispatch('open', { id: 'a' })).toBe(true);

		expect(handler).toHaveBeenCalledWith({ id: 'a' });
	});

	it('allows only one handler per command', () => {
		const bus = new CommandBus<TestCommands>();
		bus.handle('open', vi.fn());

		expect(() => bus.handle('open', vi.fn())).toThrow('open already has a handler');
	});

	it('says no when nobody handles it, or the handler refuses', () => {
		const bus = new CommandBus<TestCommands>();
		expect(bus.dispatch('open', { id: 'a' })).toBe(false);

		bus.handle('open', () => false);

		expect(bus.dispatch('open', { id: 'a' })).toBe(false);
	});

	it('frees the command when its handler lets go, and only for that handler', () => {
		const bus = new CommandBus<TestCommands>();
		const release = bus.handle('open', vi.fn());
		release();
		const second = vi.fn();
		bus.handle('open', second);

		release();
		bus.dispatch('open', { id: 'b' });

		expect(second).toHaveBeenCalled();
	});
});
