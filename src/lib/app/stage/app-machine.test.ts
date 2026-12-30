import { FnWork } from '#lib/_test/load-work';
import { describe, expect, it, vi } from 'vitest';
import { LoadableMachine } from '#lib/core/machine/loadable';
import type { Part } from '#lib/core/machine/state-machine';
import { AppMachine, type AppHooks } from './app-machine';
import type { AppLoads } from '#lib/app/game/loading';

const ok = <T>(id: string, value: T) => new LoadableMachine<T>({ work: new FnWork({ id, run: () => value }) });
const loads = (over: Partial<Record<keyof AppLoads, LoadableMachine<unknown>>> = {}) =>
    ({
        fonts: ok('fonts', true),
        gpu: ok('gpu', { ok: true }),
        code: ok('code', { code: 1 }),
        cubes: ok('cubes', 'cubes'),
        scenery: ok('scenery', 'scenery'),
        stone: ok('stone', 'stone'),
        face: ok('face', 'face'),
        ...over
    }) as unknown as AppLoads;
const settle = () => new Promise((r) => setTimeout(r, 0));

const make = (over: Partial<Record<keyof AppLoads, LoadableMachine<unknown>>> = {}) => {
    const hooks = { beginVisit: vi.fn(), grant: vi.fn(), assets: vi.fn(), chooser: vi.fn() } satisfies AppHooks;
    const start = vi.fn<() => void>();
    const stages: Part = { start, stop: vi.fn<() => void>() };
    const l = loads(over);
    const machine = new AppMachine({ loads: l, hooks, stages });
    return { machine, hooks, stages: { start }, loads: l };
};

describe('AppMachine', () => {
    it('loads nothing until armed, then goes to the chooser with the GPU’s answer', async () => {
        const { machine, hooks, loads: l } = make();
        machine.start();
        await settle();
        expect(machine.state).toBe('loading');
        expect(l.fonts.is('idle')).toBe(true);
        machine.arm();
        await settle();

        expect(machine.state).toBe('chooser');
        expect(hooks.chooser).toHaveBeenCalledWith(l.gpu);
    });

    it('warms the code and assets the world wants while the chooser loads', async () => {
        const { machine, loads: l } = make();
        machine.start();
        machine.arm();
        await settle();

        expect(l.code.is('ready')).toBe(true);
        expect(l.face.is('ready')).toBe(true);
    });

    it('moves on with what is in when patience runs out, and goes on past a failed load', async () => {
        const slow = new LoadableMachine<boolean>({ work: new FnWork({ id: 'fonts', run: () => new Promise<boolean>(() => {}) }) });
        const a = make({ fonts: slow });
        a.machine.start();
        a.machine.arm();
        await settle();
        expect(a.machine.state).toBe('loading');
        a.machine.send({ type: 'patience' });
        expect(a.machine.state).toBe('chooser');
        const broken = new LoadableMachine<boolean>({ work: new FnWork({ id: 'fonts', run: () => Promise.reject(new Error('no font')) }) });
        const b = make({ fonts: broken });
        b.machine.start();
        b.machine.arm();
        await settle();

        expect(b.machine.state).toBe('chooser');
    });

    it('lets the plain résumé choose while still loading', () => {
        const { machine } = make();
        machine.start();
        machine.send({ type: 'choose' });

        expect(machine.state).toBe('boot');
    });

    it('begins a visit on booting, saying where it came from', async () => {
        const { machine, hooks } = make();
        machine.start();
        machine.arm();
        await settle();
        machine.send({ type: 'choose' });

        expect(hooks.beginVisit).toHaveBeenCalledWith('chooser');
    });

    it('goes back to the chooser from booting on a reset', async () => {
        const { machine } = make();
        machine.start();
        machine.arm();
        await settle();
        machine.send({ type: 'choose' });
        machine.send({ type: 'reset' });

        expect(machine.state).toBe('chooser');
    });

    it('loads the game for the scan after booting, handing the scan the code and what the world is made of', async () => {
        const { machine, hooks, loads: l } = make();
        machine.start();
        machine.arm();
        await settle();
        machine.send({ type: 'choose' });
        machine.send({ type: 'booted' });
        await settle();

        expect(machine.state).toBe('scan');
        expect(hooks.assets).toHaveBeenCalledWith({ code: l.code.value, cubes: 'cubes', scenery: 'scenery', stone: 'stone' });
    });

    it('can be reset while the game is loading', async () => {
        const hang = new LoadableMachine<unknown>({ work: new FnWork({ id: 'code', run: () => new Promise(() => {}) }) });
        const { machine } = make({ code: hang });
        machine.start();
        machine.arm();
        await settle();
        machine.send({ type: 'choose' });
        machine.send({ type: 'booted' });
        expect(machine.state).toBe('loadingScan');
        machine.send({ type: 'reset' });

        expect(machine.state).toBe('chooser');
    });

    it('grants an alias at the scan and enters the world with what the scan was given', async () => {
        const { machine, hooks, stages } = make();
        machine.start();
        machine.arm();
        await settle();
        machine.send({ type: 'choose' });
        machine.send({ type: 'booted' });
        await settle();
        hooks.assets.mockClear();
        machine.send({ type: 'granted', alias: 'ghost' });

        expect(hooks.grant).toHaveBeenCalledWith('ghost');
        expect(machine.state).toBe('world');
        expect(hooks.assets).toHaveBeenCalledWith(expect.objectContaining({ cubes: 'cubes' }));
        expect(stages.start).toHaveBeenCalled();
    });

    it('replaces a burned alias in the world without leaving it, and resets from the scan or the world', async () => {
        const { machine, hooks } = make();
        machine.start();
        machine.arm();
        await settle();
        machine.send({ type: 'choose' });
        machine.send({ type: 'booted' });
        await settle();
        machine.send({ type: 'reset' });
        expect(machine.state).toBe('chooser');
        machine.send({ type: 'choose' });
        machine.send({ type: 'booted' });
        await settle();
        machine.send({ type: 'granted', alias: 'a' });
        machine.send({ type: 'granted', alias: 'b' });
        expect(machine.state).toBe('world');
        expect(hooks.grant).toHaveBeenLastCalledWith('b');
        machine.send({ type: 'reset' });

        expect(machine.state).toBe('chooser');
    });

    it('does not tell the hooks about the GPU when coming back to the chooser by a reset', async () => {
        const { machine, hooks } = make();
        machine.start();
        machine.arm();
        await settle();
        machine.send({ type: 'choose' });
        machine.send({ type: 'reset' });

        expect(hooks.chooser).toHaveBeenCalledTimes(1);
    });
});
