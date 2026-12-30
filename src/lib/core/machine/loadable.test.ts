import { FnWork } from '#lib/_test/load-work';
import { describe, expect, it, vi } from 'vitest';
import { LoadableMachine } from './loadable';

const gated = <T>(id: string) => {
    const gate: { done: (value: T) => void; fail: (error: unknown) => void } = { done: () => undefined, fail: () => undefined };
    const one = new LoadableMachine<T>({ work: new FnWork({ id, run: () => new Promise<T>((done, fail) => ([gate.done, gate.fail] = [done, fail])) }) });
    return { one, gate };
};

describe('LoadableMachine', () => {
    it('is idle until asked, then running, then ready with its value', async () => {
        const { one, gate } = gated<number>('n');
        expect(one.state).toBe('idle');
        const loaded = one.load();
        expect(one.state).toBe('running');
        gate.done(7);
        expect(await loaded).toBe(7);
        expect([one.state, one.value]).toEqual(['ready', 7]);
    });

    it('runs once however often it is asked', async () => {
        const run = vi.fn(async () => 'x');
        const one = new LoadableMachine({ work: new FnWork({ id: 'x', run }) });
        expect(one.load()).toBe(one.load());
        await one.load();
        expect(run).toHaveBeenCalledTimes(1);
    });

    it('fails with its error, and stays failed', async () => {
        const one = new LoadableMachine({ work: new FnWork({ id: 'f', run: async () => Promise.reject(new Error('no')) }) });
        await expect(one.load()).rejects.toThrow('no');
        await expect(one.load()).rejects.toThrow('no');
        expect(one.state).toBe('failed');
        expect((one.error as Error).message).toBe('no');
    });

    it('has the moves of a machine, on the state map', () => {
        const one = new LoadableMachine({ work: new FnWork({ id: 'g', run: () => 1 }) });
        expect(one.graph()).toEqual({ idle: ['running'], running: ['ready', 'failed'], ready: [], failed: [] });
        expect(one.id).toBe('load-g');
    });

    it('tells a subscriber each change, the first at once', async () => {
        const one = new LoadableMachine({ work: new FnWork({ id: 's', run: async () => 1 }) });
        const seen: string[] = [];
        one.subscribe(({ state }) => seen.push(state));
        await one.load();
        expect(seen).toEqual(['idle', 'running', 'ready']);
    });
});
