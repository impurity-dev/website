import { FnWork } from '#lib/_test/load-work';
import { describe, expect, it, vi } from 'vitest';
import { TestMachine } from '#lib/_test/states';
import { LoadableMachine } from './loadable';
import { LoadableState, type LoadingEvent } from './loadable-state';
import { moveTo, State, StateMachine, type Handoff } from './state-machine';

/** A made-up machine with params: the shapes the handoff is checked against. */
type TripState = 'packing' | 'travelling' | 'arrived';
type TripEvent = { type: 'depart'; speed: number } | { type: 'land' } | { type: 'turnBack' };
type TripParams = { packing: void; travelling: { bags: number; speed: number }; arrived: { bags: number } };

const log: string[] = [];

class PackingState extends State<TripState, TripEvent, TripParams, 'packing', 'travelling'> {
    readonly to = ['travelling'] as const;
    bags = 2;
    override readonly on = { depart: ({ speed }: { speed: number }) => moveTo('travelling', { speed }) };
    override exit() {
        log.push('packing exit');
        // what this state made, handed to the next one as part of its params
        return { bags: this.bags };
    }
}

class TravellingState extends State<TripState, TripEvent, TripParams, 'travelling', 'arrived' | 'packing'> {
    readonly to = ['arrived', 'packing'] as const;
    entered: TripParams['travelling'] | undefined;
    override readonly on = { land: () => 'arrived' as const, turnBack: () => 'packing' as const };
    override enter(from: TripState | undefined, params: TripParams['travelling']) {
        this.entered = params;
        log.push(`travelling from ${from}`);
    }
    override exit() {
        return { bags: this.entered!.bags };
    }
}

class ArrivedState extends State<TripState, TripEvent, TripParams, 'arrived', 'packing'> {
    readonly to = ['packing'] as const;
    got: TripParams['arrived'] | undefined;
    override enter(_from: TripState | undefined, params: TripParams['arrived']) {
        this.got = params;
    }
}

const trip = () => {
    const [packing, travelling, arrived] = [new PackingState(), new TravellingState(), new ArrivedState()];
    const machine = new StateMachine<TripState, TripEvent, TripParams>({ id: 'trip', initial: 'packing', states: { packing, travelling, arrived } });
    return { machine, packing, travelling, arrived };
};

describe('states as classes', () => {
    it('hands what a state leaves with to the next state, with the move’s own params over it', () => {
        const { machine, travelling } = trip();
        machine.start();
        machine.send({ type: 'depart', speed: 5 });
        expect(machine.state).toBe('travelling');
        expect(travelling.entered).toEqual({ bags: 2, speed: 5 });
    });

    it('carries params on down the line: what one state got, it can hand on', () => {
        const { machine, arrived } = trip();
        machine.start();
        machine.send({ type: 'depart', speed: 1 });
        machine.send({ type: 'land' });
        expect(arrived.got).toEqual({ bags: 2 });
    });

    it('lets a move be given params directly, and the moved-to state sees where it came from', () => {
        log.length = 0;
        const { machine, travelling } = trip();
        machine.start();
        machine.go('travelling', { speed: 9 });
        expect(travelling.entered).toEqual({ bags: 2, speed: 9 });
        expect(log).toContain('travelling from packing');
    });

    it('can start in a state with params', () => {
        const { machine, travelling } = trip();
        machine.startAt('travelling', { bags: 4, speed: 1 });
        expect(travelling.entered).toEqual({ bags: 4, speed: 1 });
    });

    it('still refuses a move the state does not list', () => {
        const { machine } = trip();
        machine.start();
        expect(() => machine.go('arrived', { bags: 1 })).toThrow(/invalid transition/);
    });

    it('shows its graph from the classes, and runs inline states beside them', () => {
        const { machine } = trip();
        expect(machine.graph()).toEqual({ packing: ['travelling'], travelling: ['arrived', 'packing'], arrived: ['packing'] });
        const mixed = new TestMachine<'a' | 'b'>({ id: 'mixed', initial: 'a', states: { a: { to: ['b'] }, b: { to: ['a'] } } });
        mixed.start();
        mixed.go('b');
        expect(mixed.state).toBe('b');
    });

    it('is checked as it is written: params fit the state they go to', () => {
        const { machine } = trip();
        // never called: only the compiler reads these
        const misuse = () => {
            // @ts-expect-error a state that takes no params is given some
            machine.go('packing', { bags: 1 });
            // @ts-expect-error `bags` is a number
            machine.go('travelling', { bags: 'two' });
        };
        expect(misuse).toBeTypeOf('function');
        // a handoff must be part of what some next state takes
        // @ts-expect-error `colour` is no param of any state it may go to
        const wrong: Handoff<TripParams, 'travelling' | 'arrived'> = { colour: 'red' };
        expect(wrong).toBeDefined();
    });
});

type LoadingMachineState = 'loading' | 'ready';
type LoadingMachineParams = { loading: void; ready: { font: string; gpu: string } };

class ReadyState extends State<LoadingMachineState, LoadingEvent, LoadingMachineParams, 'ready', 'loading'> {
    readonly to = ['loading'] as const;
    got: LoadingMachineParams['ready'] | undefined;
    override enter(_from: LoadingMachineState | undefined, params: LoadingMachineParams['ready']) {
        this.got = params;
    }
}

const gated = <T>(id: string) => {
    const gate: { done: (value: T) => void; fail: (error: unknown) => void } = { done: () => undefined, fail: () => undefined };
    const one = new LoadableMachine<T>({ work: new FnWork({ id, run: () => new Promise<T>((done, fail) => ([gate.done, gate.fail] = [done, fail])) }) });
    return { one, gate };
};

const waiting = () => {
    const font = gated<string>('font');
    const gpu = gated<string>('gpu');
    class AppLoadableState extends LoadableState<
        LoadingMachineState,
        LoadingEvent,
        LoadingMachineParams,
        'loading',
        'ready',
        { font: LoadableMachine<string>; gpu: LoadableMachine<string> }
    > {
        readonly to = ['ready'] as const;
        readonly loads = { font: font.one, gpu: gpu.one };
        readonly next = 'ready' as const;
    }
    const [loading, ready] = [new AppLoadableState(), new ReadyState()];
    const machine = new StateMachine<LoadingMachineState, LoadingEvent, LoadingMachineParams>({ id: 'loading', initial: 'loading', states: { loading, ready } });
    return { machine, loading, ready, font, gpu };
};

describe('loadable states', () => {
    it('wait, then move on by themselves and hand what they loaded to the next state', async () => {
        const { machine, loading, ready, font, gpu } = waiting();
        loading.arm();
        machine.start();
        font.gate.done('mono');
        await font.one.load();
        expect(machine.state).toBe('loading');
        gpu.gate.done('ok');
        await gpu.one.load();
        expect(machine.state).toBe('ready');
        expect(ready.got).toEqual({ font: 'mono', gpu: 'ok' });
    });

    it('fetch nothing until armed', () => {
        const { machine, loading, font } = waiting();
        machine.start();
        expect(font.one.state).toBe('idle');
        loading.arm();
        expect(font.one.state).toBe('running');
    });

    it('move on with what is in when patience runs out', async () => {
        const { machine, loading, ready, font } = waiting();
        loading.arm();
        machine.start();
        font.gate.done('mono');
        await font.one.load();
        machine.send({ type: 'patience' });
        expect(machine.state).toBe('ready');
        expect(ready.got).toEqual({ font: 'mono' });
    });

    it('do not block on a failed load: they go on without its value', async () => {
        const { machine, loading, ready, font, gpu } = waiting();
        loading.arm();
        machine.start();
        font.gate.done('mono');
        gpu.gate.fail(new Error('no gpu'));
        await font.one.load();
        await gpu.one.load().catch(() => undefined);
        expect(machine.state).toBe('ready');
        expect(ready.got).toEqual({ font: 'mono' });
    });

    it('go at once when everything is already loaded', async () => {
        const { machine, loading, ready, font, gpu } = waiting();
        loading.arm();
        const loaded = Promise.all([font.one.load(), gpu.one.load()]);
        font.gate.done('a');
        gpu.gate.done('b');
        await loaded;
        machine.start();
        expect(machine.state).toBe('ready');
        expect(ready.got).toEqual({ font: 'a', gpu: 'b' });
    });

    it('stop listening once left', async () => {
        const { machine, loading, font, gpu } = waiting();
        loading.arm();
        machine.start();
        machine.send({ type: 'patience' });
        const after = vi.fn();
        machine.onChange(after);
        font.gate.done('x');
        gpu.gate.done('y');
        await Promise.all([font.one.load(), gpu.one.load()]);
        expect(after).not.toHaveBeenCalled();
    });
});
