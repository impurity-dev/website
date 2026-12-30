import { FnWork } from '#lib/_test/load-work';
import { describe, expect, it } from 'vitest';
import { LoadableMachine } from './loadable';
import { LoadableState } from './loadable-state';
import { State, StateMachine } from './state-machine';

type S = 'loading' | 'done';
type E = { type: 'patience' } | { type: 'other' };
type P = { loading: void; done: { a?: number; b?: string } };

class Done extends State<S, E, P, 'done'> {
    readonly to = [] as const;
    got: P['done'] | undefined;
    override enter(_from: S | undefined, params: P['done']) {
        this.got = params;
    }
}

const make = () => {
    const a = new LoadableMachine<number>({ work: new FnWork({ id: 'a', run: async () => 1 }) });
    const b = new LoadableMachine<string>({ work: new FnWork({ id: 'b', run: async () => 'x' }) });
    class Loading extends LoadableState<S, E, P, 'loading', 'done', { a: typeof a; b: typeof b }> {
        readonly to = ['done'] as const;
        readonly next = 'done' as const;
        readonly loads = { a, b };
        readonly warm: readonly LoadableMachine<unknown>[] = [];
    }
    const loading = new Loading();
    const done = new Done();
    const machine = new StateMachine<S, E, P>({ id: 'm', initial: 'loading', states: { loading, done } });
    return { a, b, loading, done, machine };
};
const settle = () => new Promise((r) => setTimeout(r, 0));

describe('LoadableState', () => {
    it('fetches nothing until armed, then waits for every load and hands the values on', async () => {
        const { a, loading, done, machine } = make();
        machine.start();
        await settle();
        expect(a.is('idle')).toBe(true);
        expect(machine.state).toBe('loading');
        loading.arm();
        await settle();

        expect(machine.state).toBe('done');
        expect(done.got).toEqual({ a: 1, b: 'x' });
    });

    it('fetches at once if armed before it is entered', async () => {
        const { loading, done, machine, a } = make();
        loading.arm();
        machine.start();
        await settle();

        expect(a.is('ready')).toBe(true);
        expect(done.got).toEqual({ a: 1, b: 'x' });
    });

    it('goes on with what is in when patience runs out', async () => {
        const slow = new LoadableMachine<string>({ work: new FnWork({ id: 'b', run: () => new Promise<string>(() => {}) }) });
        const a = new LoadableMachine<number>({ work: new FnWork({ id: 'a', run: async () => 1 }) });
        class Loading extends LoadableState<S, E, P, 'loading', 'done', { a: typeof a; b: typeof slow }> {
            readonly to = ['done'] as const;
            readonly next = 'done' as const;
            readonly loads = { a, b: slow };
        }
        const loading = new Loading();
        const done = new Done();
        const machine = new StateMachine<S, E, P>({ id: 'm', initial: 'loading', states: { loading, done } });
        machine.start();
        loading.arm();
        await settle();
        expect(machine.state).toBe('loading');
        machine.send({ type: 'patience' });

        expect(machine.state).toBe('done');
        expect(done.got).toEqual({ a: 1 });
    });

    it('goes on past a failed load, with what did load', async () => {
        const a = new LoadableMachine<number>({ work: new FnWork({ id: 'a', run: async () => 1 }) });
        const bad = new LoadableMachine<string>({ work: new FnWork({ id: 'b', run: async () => Promise.reject(new Error('no')) }) });
        class Loading extends LoadableState<S, E, P, 'loading', 'done', { a: typeof a; b: typeof bad }> {
            readonly to = ['done'] as const;
            readonly next = 'done' as const;
            readonly loads = { a, b: bad };
        }
        const loading = new Loading();
        const done = new Done();
        const machine = new StateMachine<S, E, P>({ id: 'm', initial: 'loading', states: { loading, done } });
        machine.start();
        loading.arm();
        await settle();

        expect(done.got).toEqual({ a: 1 });
    });

    it('also warms what a later state will want, without waiting on it', async () => {
        const warm = new LoadableMachine<number>({ work: new FnWork({ id: 'w', run: async () => 9 }) });
        const a = new LoadableMachine<number>({ work: new FnWork({ id: 'a', run: async () => 1 }) });
        class Loading extends LoadableState<S, E, P, 'loading', 'done', { a: typeof a }> {
            readonly to = ['done'] as const;
            readonly next = 'done' as const;
            readonly loads = { a };
            override readonly warm = [warm];
        }
        const loading = new Loading();
        const machine = new StateMachine<S, E, P>({ id: 'm', initial: 'loading', states: { loading, done: new Done() } });
        machine.start();
        loading.arm();
        await settle();

        expect(warm.is('ready')).toBe(true);
    });

    it('takes the state’s own other moves too', () => {
        class Loading extends LoadableState<S, E, P, 'loading', 'done', Record<string, never>> {
            readonly to = ['done'] as const;
            readonly next = 'done' as const;
            readonly loads = {};
            constructor() {
                super({ also: { other: () => 'done' as const } });
            }
        }
        const done = new Done();
        const loading = new Loading();
        const machine = new StateMachine<S, E, P>({ id: 'm', initial: 'loading', states: { loading, done } });
        machine.start();
        // nothing to wait on: it is on its way before anyone asks
        expect(machine.state).toBe('done');
    });
});
