import { describe, expect, it, vi } from 'vitest';
import { SimRunner } from './sim-runner';

class Counter extends SimRunner {
    total = 0;
    advance = (ms: number) => void (this.total += ms);
}

describe('SimRunner', () => {
    it('advances by real time times its speed', () => {
        const sim = new Counter();
        sim.speed = 4;
        sim.frame(10);

        expect(sim.total).toBe(40);
    });

    it('stands still while paused', () => {
        const sim = new Counter();
        sim.paused = true;
        sim.frame(50);

        expect(sim.total).toBe(0);
    });

    it('tells followers now, then only every hundred milliseconds of frames', () => {
        const sim = new Counter();
        const heard = vi.fn();
        sim.subscribe(heard);
        for (let i = 0; i < 9; i++) sim.frame(10);
        expect(heard).toHaveBeenCalledTimes(1);
        sim.frame(10);

        expect(heard).toHaveBeenCalledTimes(2);
        expect(heard).toHaveBeenLastCalledWith(1);
    });

    it('stops telling one that unsubscribes', () => {
        const sim = new Counter();
        const heard = vi.fn();
        const off = sim.subscribe(heard);
        off();
        sim.changed();

        expect(heard).toHaveBeenCalledTimes(1);
    });
});
