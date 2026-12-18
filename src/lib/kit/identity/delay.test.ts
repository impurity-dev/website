import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Delay } from './delay';

describe('Sleeper', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('settles a pause once its time has passed', async () => {
        const delay = new Delay();
        const done = vi.fn();
        void delay.sleep(500).then(done);
        await vi.advanceTimersByTimeAsync(499);
        expect(done).not.toHaveBeenCalled();
        await vi.advanceTimersByTimeAsync(1);
        expect(done).toHaveBeenCalledOnce();
    });

    it('never settles a pause that was waiting when it was disposed', async () => {
        const delay = new Delay();
        const done = vi.fn();
        void delay.sleep(500).then(done);
        delay.dispose();
        await vi.advanceTimersByTimeAsync(1000);
        expect(done).not.toHaveBeenCalled();
        expect(vi.getTimerCount()).toBe(0);
    });

    it('never settles a pause asked for after it was disposed', async () => {
        const delay = new Delay();
        delay.dispose();
        const done = vi.fn();
        void delay.sleep(10).then(done);
        await vi.advanceTimersByTimeAsync(100);
        expect(done).not.toHaveBeenCalled();
    });
});
