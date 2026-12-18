import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { get } from 'svelte/store';
import { Arrival, ARRIVAL_DELAYS_MS, ARRIVAL_STEPS } from './arrival';
import { Settings } from '#lib/core/settings';

const options = {
    fontsReady: () => Promise.resolve(),
    nextFrame: (run: () => void) => {
        run();
        return () => {};
    },
    settings: new Settings({ matches: () => false })
};
const litSteps = (arrival: Arrival) => ARRIVAL_STEPS.filter((step) => get(arrival)[step]);

describe('the landing page arriving', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('has nothing lit until it starts', async () => {
        const arrival = new Arrival(options);
        await vi.advanceTimersByTimeAsync(5000);
        expect(litSteps(arrival)).toEqual([]);
    });

    it('lights each part in its turn, the name first and the last card last', async () => {
        const arrival = new Arrival(options);
        arrival.start();
        await vi.advanceTimersByTimeAsync(0);
        expect(litSteps(arrival)).toEqual(['name']);
        const order: string[] = [];
        for (const ms of [100, 100, 150, 150, 150]) {
            await vi.advanceTimersByTimeAsync(ms);
            order.push(litSteps(arrival).at(-1)!);
        }
        expect(order).toEqual(['headline', 'ask', 'plain', 'soon', 'hack']);
        expect(litSteps(arrival)).toEqual([...ARRIVAL_STEPS]);
        // the delays are the ones written down
        expect(ARRIVAL_DELAYS_MS.hack).toBe(650);
    });

    it('lights everything at once under reduced motion', async () => {
        const arrival = new Arrival({
            ...options,
            settings: new Settings({ matches: () => true })
        });
        arrival.start();
        await vi.advanceTimersByTimeAsync(0);
        expect(litSteps(arrival)).toEqual([...ARRIVAL_STEPS]);
    });

    it('goes ahead without the font if it is slow, after a moment', async () => {
        const arrival = new Arrival({ ...options, fontsReady: () => new Promise(() => {}) });
        arrival.start();
        await vi.advanceTimersByTimeAsync(599);
        expect(litSteps(arrival)).toEqual([]);
        await vi.advanceTimersByTimeAsync(1);
        expect(litSteps(arrival)).toEqual(['name']);
    });

    it('waits for the font when it comes in time', async () => {
        let arrive!: () => void;
        const arrival = new Arrival({
            ...options,
            fontsReady: () => new Promise<void>((done) => (arrive = done))
        });
        arrival.start();
        await vi.advanceTimersByTimeAsync(300);
        expect(litSteps(arrival)).toEqual([]);
        arrive();
        await vi.advanceTimersByTimeAsync(0);
        expect(litSteps(arrival)).toEqual(['name']);
    });

    it('lights nothing more once the page is gone', async () => {
        const arrival = new Arrival(options);
        arrival.start();
        await vi.advanceTimersByTimeAsync(0);
        arrival.dispose();
        await vi.advanceTimersByTimeAsync(2000);
        expect(litSteps(arrival)).toEqual(['name']);
    });
});
