import { describe, expect, it } from 'vitest';
import { ViewportMachine } from './host-lifecycle';

describe('the 3D world’s life', () => {
    const life = () => {
        const machine = new ViewportMachine();
        machine.start();
        return machine;
    };

    it('loads, and is up', () => {
        const machine = life();
        machine.send({ type: 'loaded' });
        expect(machine.state).toBe('ready');
    });

    it('can fail, and be told so only while it is loading', () => {
        const machine = life();
        machine.send({ type: 'failed' });
        machine.send({ type: 'loaded' });
        expect(machine.state).toBe('failed');
    });

    it('is gone for good once disposed, whatever comes after', () => {
        const machine = life();
        machine.send({ type: 'dispose' });
        for (const type of ['loaded', 'failed', 'dispose'] as const) machine.send({ type });
        expect(machine.state).toBe('disposed');
        expect(machine.graph().disposed).toEqual([]);
    });
});
