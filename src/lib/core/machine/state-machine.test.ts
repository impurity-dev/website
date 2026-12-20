import { describe, expect, it, vi } from 'vitest';
import { TestMachine } from '#lib/_test/states';
import { InvalidTransition, parsePath, pathOf } from './state-machine';

type Name = 'idle' | 'running' | 'stopped';
type Event = { type: 'poke' } | { type: 'finish'; code: number };

const setup = (log: string[] = []) => {
    const hooks = (name: Name) => ({
        enter: () => void log.push(`enter:${name}`),
        exit: () => void log.push(`exit:${name}`)
    });
    const finished = vi.fn();
    const machine = new TestMachine<Name, Event>({
        id: 'job',
        initial: 'idle',
        states: {
            idle: { ...hooks('idle'), to: ['running'], on: { poke: () => 'running' } },
            running: {
                ...hooks('running'),
                to: ['stopped', 'idle', 'running'],
                on: {
                    finish: ({ code }) => {
                        finished(code);
                        return 'stopped';
                    },
                    poke: () => {}
                }
            },
            stopped: { ...hooks('stopped'), to: [] }
        }
    });
    return { machine, log, finished };
};

describe('Machine', () => {
    it('can start part way, entering only that state', () => {
        const { machine, log } = setup();

        machine.startAt('running');

        expect(machine.state).toBe('running');
        expect(log).toEqual(['enter:running']);
        machine.start();
        expect(machine.state).toBe('running');
    });

    it('will not start in a state it does not have', () => {
        const { machine } = setup();

        expect(() => machine.startAt('lost' as Name)).toThrow('no such state: lost');
        expect(machine.running).toBe(false);
    });

    it('does nothing until it is started', () => {
        const { machine, log } = setup();

        expect(machine.running).toBe(false);
        expect(machine.send({ type: 'poke' })).toBe(false);
        expect(() => machine.go('running')).toThrow(InvalidTransition);
        expect(log).toEqual([]);
    });

    it('leaves one state before entering the next, and says so once it is done', () => {
        const { machine, log } = setup();
        machine.onChange(({ from, to }) => log.push(`changed:${from}>${to}`));

        machine.start();
        machine.go('running');

        expect(log).toEqual(['enter:idle', 'exit:idle', 'enter:running', 'changed:idle>running']);
    });

    it('refuses moves the current state does not list, and stays where it was', () => {
        const { machine, log } = setup();
        machine.start();

        expect(() => machine.go('stopped')).toThrow('job: invalid transition: idle -> stopped');
        expect(machine.state).toBe('idle');
        expect(log).toEqual(['enter:idle']);
        expect(machine.can('stopped')).toBe(false);
        expect(machine.can('running')).toBe(true);
    });

    it('rejects a graph that names a state it does not have', () => {
        const states = { a: { to: ['b'] } } as unknown as Record<'a', { to: 'a'[] }>;

        expect(() => new TestMachine({ id: 'x', initial: 'a', states })).toThrow('no such state: b');
    });

    it('handles events by state, passing their payload', () => {
        const { machine, finished } = setup();
        machine.start();

        expect(machine.send({ type: 'finish', code: 1 })).toBe(false);
        expect(machine.send({ type: 'poke' })).toBe(true);
        expect(machine.send({ type: 'poke' })).toBe(true);
        expect(machine.state).toBe('running');
        expect(machine.send({ type: 'finish', code: 7 })).toBe(true);

        expect(finished).toHaveBeenCalledWith(7);
        expect(machine.state).toBe('stopped');
    });

    it('re-enters a state that lists itself', () => {
        const { machine, log } = setup();
        machine.start();
        machine.go('running');
        log.length = 0;

        machine.go('running');

        expect(log).toEqual(['exit:running', 'enter:running']);
    });

    it('finishes a move before starting one asked for in the middle of it', () => {
        const { machine, log } = setup();
        machine.start();
        machine.onChange(({ to }) => {
            if (to !== 'running') return;
            machine.go('stopped');
            log.push(`still:${machine.state}`);
        });

        machine.go('running');

        expect(log.slice(-3)).toEqual(['still:running', 'exit:running', 'enter:stopped']);
    });

    it('keeps working after a hook throws', () => {
        let broken = true;
        const machine = new TestMachine<'a' | 'b'>({
            id: 'x',
            initial: 'a',
            states: {
                a: { to: ['b'] },
                b: {
                    to: ['a'],
                    enter: () => {
                        if (broken) throw new Error('boom');
                    }
                }
            }
        });
        machine.start();
        expect(() => machine.go('b')).toThrow('boom');
        broken = false;

        machine.go('a');

        expect(machine.state).toBe('a');
    });

    it('rests at its first state once stopped, and can start again', () => {
        const { machine, log } = setup();
        machine.start();
        machine.go('running');
        log.length = 0;

        machine.stop();

        expect(log).toEqual(['exit:running']);
        expect(machine.state).toBe('idle');
        expect(machine.path()).toEqual([]);
        machine.start();
        expect(log.at(-1)).toBe('enter:idle');
    });
});

describe('a machine of machines', () => {
    type Inner = 'one' | 'two';
    type Outer = 'closed' | 'open';
    type Event = { type: 'next' } | { type: 'close' };

    const setup = () => {
        const log: string[] = [];
        const inner = new TestMachine<Inner, Event>({
            id: 'inner',
            initial: 'one',
            states: {
                one: {
                    to: ['two'],
                    enter: () => void log.push('enter:one'),
                    exit: () => void log.push('exit:one'),
                    on: { next: () => 'two' }
                },
                two: { to: [], exit: () => void log.push('exit:two') }
            }
        });
        const outerNext = vi.fn();
        const outer = new TestMachine<Outer, Event>({
            id: 'outer',
            initial: 'closed',
            states: {
                closed: { to: ['open'] },
                open: {
                    to: ['closed'],
                    enter: () => void log.push('enter:open'),
                    exit: () => void log.push('exit:open'),
                    child: inner,
                    on: { next: () => void outerNext(), close: () => 'closed' }
                }
            }
        });
        outer.start();
        return { outer, inner, outerNext, log };
    };

    it('starts the child on the way in and stops it on the way out, inside out', () => {
        const { outer, inner, log } = setup();
        expect(inner.running).toBe(false);

        outer.go('open');
        expect(outer.path()).toEqual(['outer:open', 'inner:one']);
        outer.go('closed');

        expect(inner.running).toBe(false);
        expect(log).toEqual(['enter:open', 'enter:one', 'exit:one', 'exit:open']);
    });

    it('offers an event to the child first, and to the parent only if unhandled', () => {
        const { outer, inner, outerNext } = setup();
        outer.go('open');

        outer.send({ type: 'next' });
        expect(inner.state).toBe('two');
        expect(outerNext).not.toHaveBeenCalled();

        outer.send({ type: 'next' });
        expect(outerNext).toHaveBeenCalledOnce();
        outer.send({ type: 'close' });
        expect(outer.state).toBe('closed');
    });

    it('begins the child afresh on every visit', () => {
        const { outer, inner } = setup();
        outer.go('open');
        outer.send({ type: 'next' });

        outer.go('closed');
        outer.go('open');

        expect(inner.state).toBe('one');
    });

    it('is dealt an event by its parent only when it can take it', () => {
        const late = vi.fn();
        const inner = new TestMachine<'one' | 'two', Event>({
            id: 'inner',
            initial: 'one',
            states: {
                one: { to: ['two'], on: { next: () => 'two' } },
                // a second `next` that reached it later, were it kept for it, would be heard here
                two: { to: [], on: { next: () => void late() } }
            }
        });
        const outerNext = vi.fn();
        const outer = new TestMachine<'closed' | 'open', Event>({
            id: 'outer',
            initial: 'closed',
            states: {
                closed: { to: ['open'] },
                open: { to: ['closed'], child: inner, on: { next: () => void outerNext() } }
            }
        });
        outer.start();
        outer.go('open');
        // the child is in the middle of a move of its own when the parent is told something
        inner.onChange(() => {
            outer.send({ type: 'next' });
        });

        inner.send({ type: 'next' });

        expect(inner.state).toBe('two');
        expect(outerNext).toHaveBeenCalledOnce();
        expect(late).not.toHaveBeenCalled();
    });

    it('announces being stopped as a change, so whoever watches hears of it', () => {
        const { outer, inner } = setup();
        outer.go('open');
        outer.send({ type: 'next' });
        const heard: string[] = [];
        inner.onChange(({ from, to }) => heard.push(`${from}>${to}`));

        outer.go('closed');

        expect(heard).toEqual(['two>one']);
    });
});

describe('state paths', () => {
    const inner = new TestMachine<'a' | 'b'>({
        id: 'inner',
        initial: 'a',
        states: { a: { to: ['b'] }, b: { to: ['a'] } }
    });
    const outer = new TestMachine<'x' | 'y'>({
        id: 'outer',
        initial: 'x',
        states: { x: { to: ['y'] }, y: { to: ['x'], child: inner } }
    });

    it('names a state from the root once its machine has been started inside another', () => {
        expect(outer.statePath('x')).toBe('outer:x');
        outer.start();
        outer.go('y');
        expect(inner.statePath('b')).toBe('outer:y:inner:b');
        expect(inner.here).toBe('outer:y:inner:a');
        expect(pathOf(outer.path())).toBe('outer:y:inner:a');
        outer.stop();
    });

    it('reads a path back into machine and state pairs, and refuses a broken one', () => {
        expect(parsePath('outer:y:inner:b')).toEqual([
            { machine: 'outer', state: 'y' },
            { machine: 'inner', state: 'b' }
        ]);
        expect(() => parsePath('outer:y:inner')).toThrow();
        expect(() => parsePath('outer::inner:b')).toThrow();
        expect(() => inner.statePath('nope')).toThrow(InvalidTransition);
    });
});
