import { describe, expect, it, vi } from 'vitest';
import { InvalidTransition, StateMachine, type State } from './state-machine';

type Name = 'idle' | 'running' | 'stopped';
type Ctx = { id: number };

const state = (name: Name, allowed: Name[], log: string[] = []): State<Name, Ctx> => ({
	name,
	onEnter: vi.fn(async () => {
		log.push(`enter:${name}`);
	}),
	onExit: vi.fn(async () => {
		log.push(`exit:${name}`);
	}),
	transitions: Object.fromEntries(allowed.map((n) => [n, { id: 0 }])) as Record<Name, Ctx>
});

const setup = () => {
	const log: string[] = [];
	const idle = state('idle', ['running'], log);
	const running = state('running', ['stopped', 'idle'], log);
	const stopped = state('stopped', [], log);
	const context = { id: 1 };
	const machine = new StateMachine<Name, Ctx>({
		initial: idle,
		context,
		states: [idle, running, stopped]
	});
	return { log, idle, running, stopped, context, machine };
};

describe('StateMachine', () => {
	it('enters the initial state with the initial context', () => {
		const { idle, context, machine } = setup();

		expect(machine.getState()).toBe(idle);
		expect(idle.onEnter).toHaveBeenCalledWith(context);
	});

	it('exits the current state before entering the next', async () => {
		const { log, running, machine } = setup();
		const ctx = { id: 2 };

		await machine.goTo('running', ctx);

		expect(machine.getState()).toBe(running);
		expect(log).toEqual(['enter:idle', 'exit:idle', 'enter:running']);
		expect(running.onEnter).toHaveBeenCalledWith(ctx);
	});

	it('rejects transitions the current state does not allow', async () => {
		const { idle, machine } = setup();

		await expect(machine.goTo('stopped', { id: 2 })).rejects.toThrow(InvalidTransition);
		await expect(machine.goTo('stopped', { id: 2 })).rejects.toThrow(
			'Invalid transition: idle -> stopped'
		);
		expect(machine.getState()).toBe(idle);
		expect(idle.onExit).not.toHaveBeenCalled();
	});

	it('rejects allowed transitions to states that were never registered', async () => {
		const idle = state('idle', ['running']);
		const machine = new StateMachine<Name, Ctx>({
			initial: idle,
			context: { id: 1 },
			states: [idle]
		});

		await expect(machine.goTo('running', { id: 2 })).rejects.toThrow(
			'Transition not registered: running'
		);
		expect(machine.getState()).toBe(idle);
	});

	it('supports chained transitions', async () => {
		const { stopped, machine } = setup();

		await machine.goTo('running', { id: 2 });
		await machine.goTo('stopped', { id: 3 });

		expect(machine.getState()).toBe(stopped);
	});
});
