import { describe, expect, it, vi } from 'vitest';
import type { Part } from '#lib/core/machine/state-machine';
import { StageMachine, type StageHooks } from './stage-machine';

const part = (): Part & { start: ReturnType<typeof vi.fn<() => void>>; stop: ReturnType<typeof vi.fn<() => void>> } => ({
    start: vi.fn<() => void>(),
    stop: vi.fn<() => void>(),
    offer: () => false
});

const make = (over: Partial<Record<keyof StageHooks, unknown>> = {}) => {
    const hooks = {
        passing: vi.fn(),
        welcome: vi.fn(),
        dismiss: vi.fn(),
        worldUp: vi.fn(() => false),
        storyStarted: vi.fn(() => false),
        storyActive: vi.fn(() => false),
        fightOpen: vi.fn(() => false),
        ...over
    } as unknown as StageHooks & Record<keyof StageHooks, ReturnType<typeof vi.fn>>;
    const [steps, phases] = [part(), part()];
    const machine = new StageMachine({ hooks, steps, phases });
    return { machine, hooks, steps, phases };
};

describe('StageMachine', () => {
    it('waits for the world, passing time in the crew’s tips and the Watcher', () => {
        const { machine, hooks } = make();
        machine.start();
        machine.send({ type: 'tick', dt: 0.5 });

        expect(machine.state).toBe('waiting');
        expect(hooks.passing).toHaveBeenCalledWith(0.5);
    });

    it('goes straight to ready if the world was up while the scan still had the screen', () => {
        const { machine } = make({ worldUp: () => true });
        machine.start();

        expect(machine.state).toBe('opening');
    });

    it('opens the story when ready for the first time, and runs its steps inside', () => {
        const { machine, steps } = make();
        machine.start();
        machine.send({ type: 'ready' });

        expect(machine.state).toBe('opening');
        expect(steps.start).toHaveBeenCalled();
    });

    it('is free to explore when ready after a story that has ended', () => {
        const { machine } = make({ storyStarted: () => true, storyActive: () => false });
        machine.start();
        machine.send({ type: 'ready' });

        expect(machine.state).toBe('explore');
    });

    it('leaves the opening only once the story is over', () => {
        const active = { on: true };
        const { machine, steps } = make({ storyStarted: () => true, storyActive: () => active.on });
        machine.start();
        machine.go('opening');
        machine.send({ type: 'storyOver' });
        expect(machine.state).toBe('opening');
        active.on = false;
        machine.send({ type: 'storyOver' });

        expect(machine.state).toBe('explore');
        expect(steps.stop).toHaveBeenCalled();
    });

    it('welcomes the visitor on entering free play, and passes time there too', () => {
        const { machine, hooks } = make();
        machine.start();
        machine.go('explore');
        machine.send({ type: 'tick', dt: 1 });

        expect(hooks.welcome).toHaveBeenCalledOnce();
        expect(hooks.passing).toHaveBeenCalledWith(1);
    });

    it('returns to the opening from free play on ready when the story has not begun, and not otherwise', () => {
        const started = { on: false };
        const { machine } = make({ storyStarted: () => started.on });
        machine.start();
        machine.go('explore');
        started.on = true;
        machine.send({ type: 'ready' });
        expect(machine.state).toBe('explore');
        started.on = false;
        machine.send({ type: 'ready' });

        expect(machine.state).toBe('opening');
    });

    it('takes a depart in free play without moving', () => {
        const { machine } = make();
        machine.start();
        machine.go('explore');

        expect(machine.send({ type: 'depart' })).toBe(true);
        expect(machine.state).toBe('explore');
    });

    it('goes to the blackout with what is carried and starts its phases, then back once the fight is over', () => {
        const open = { on: true };
        const { machine, phases } = make({ fightOpen: () => open.on });
        machine.start();
        machine.go('explore');
        machine.send({ type: 'blackout', held: ['key'] as never });
        expect(machine.state).toBe('blackout');
        expect(phases.start).toHaveBeenCalled();
        machine.send({ type: 'fightOver' });
        expect(machine.state).toBe('blackout');
        open.on = false;
        machine.send({ type: 'fightOver' });

        expect(machine.state).toBe('explore');
    });

    it('can be forced into the blackout with nothing carried', () => {
        const { machine } = make();
        machine.start();

        expect(() => machine.force('blackout')).not.toThrow();
        expect(machine.state).toBe('blackout');
    });

    it('plays the cinematic from anywhere, dismissing the Watcher, and ends it in free play', () => {
        const { machine, hooks } = make();
        machine.start();
        machine.send({ type: 'cinematic' });
        expect(machine.state).toBe('cinematic');
        expect(hooks.dismiss).toHaveBeenCalledOnce();
        machine.send({ type: 'cinematicEnd' });

        expect(machine.state).toBe('explore');
    });

    it('leaves the cinematic when the shell departs, or for the fight', () => {
        const a = make();
        a.machine.start();
        a.machine.send({ type: 'cinematic' });
        a.machine.send({ type: 'depart' });
        expect(a.machine.state).toBe('explore');
        const b = make();
        b.machine.start();
        b.machine.send({ type: 'cinematic' });
        b.machine.send({ type: 'blackout', held: [] });

        expect(b.machine.state).toBe('blackout');
    });

    it('goes to the cinematic from the blackout', () => {
        const { machine } = make();
        machine.start();
        machine.go('blackout', { held: [] });
        machine.send({ type: 'cinematic' });

        expect(machine.state).toBe('cinematic');
    });
});
