import { describe, expect, it } from 'vitest';
import { DESTINATIONS } from '#lib/content/locations';
import { Outages } from '#lib/kit/watcher/hunt/outages';
import { SERVICES } from './watcher-services';

describe('services', () => {
    it('has one behind every gate', () => {
        expect(SERVICES).toEqual(DESTINATIONS.map((d) => d.id));
    });

    it('marks what is down, one bit each, until it restarts', () => {
        const outages = new Outages({ count: 5, seconds: 10 });
        outages.kill(0);
        outages.kill(3);
        expect(outages.mask).toBe(0b01001);
        outages.tick(11);
        expect(outages.mask).toBe(0);
    });
});
