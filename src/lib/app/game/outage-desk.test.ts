import { describe, expect, it, vi } from 'vitest';
import { Outages } from '#lib/kit/watcher';
import { OutageDesk } from './outage-desk';

describe('the outage desk', () => {
    it('tells of a kill that happened, and of nothing else', () => {
        const onKilled = vi.fn();
        const desk = new OutageDesk({ outages: new Outages({ count: 2, seconds: 5 }), onKilled });
        expect(desk.kill(0)).toBe(true);
        expect(desk.kill(0)).toBe(false);
        expect(onKilled).toHaveBeenCalledTimes(1);
        expect(onKilled).toHaveBeenCalledWith(0);
        expect(desk.status()).toEqual([5, 0]);
    });
});
