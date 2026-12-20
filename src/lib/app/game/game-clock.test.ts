import { afterEach, describe, expect, it, vi } from 'vitest';
import { startClock } from './game-clock';

const frames: ((now: number) => void)[] = [];
const cancelled = vi.fn();

afterEach(() => {
    frames.length = 0;
    cancelled.mockReset();
    vi.unstubAllGlobals();
});

const stub = () => {
    vi.stubGlobal('requestAnimationFrame', (f: (now: number) => void) => frames.push(f));
    vi.stubGlobal('cancelAnimationFrame', cancelled);
};
const frame = (now: number) => frames.shift()!(now);

describe('startClock', () => {
    it('ticks with the seconds between frames, but not on the first', () => {
        stub();
        const tick = vi.fn();
        startClock(tick);
        frame(1000);
        expect(tick).not.toHaveBeenCalled();
        frame(1016);

        expect(tick).toHaveBeenCalledWith(0.016);
    });

    it('never ticks backwards', () => {
        stub();
        const tick = vi.fn();
        startClock(tick);
        frame(1000);
        frame(900);

        expect(tick).toHaveBeenCalledWith(0);
    });

    it('stops asking for frames once stopped', () => {
        stub();
        const stop = startClock(vi.fn());
        stop();

        expect(cancelled).toHaveBeenCalledOnce();
    });
});
