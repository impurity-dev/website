import { describe, expect, it } from 'vitest';
import { Tally } from '#lib/core/data/tally';
import { Registry } from '#lib/core/lifecycle/registry';
import type { AppName } from '#lib/sims/system/services/fleet/fleet';
import { Serving, type ServingProps } from './serving';

type Instance = { name: string; app: AppName; node: string; ready: boolean };

const make = (over: { up?: (id: string) => boolean; reachable?: () => boolean; loss?: number; hung?: boolean; instances?: Instance[]; rate?: number } = {}) => {
    const instances = over.instances ?? [{ name: 'web-1', app: 'web', node: 'worker-a-1', ready: true }];
    const containers = new Registry<{ phase: string; ready: boolean; hungAt: number | undefined }>({ what: 'container' });
    for (const i of instances) containers.put(i.name, { phase: 'Running', ready: i.ready, hungAt: over.hung ? 0 : undefined });
    const props = {
        step: 100,
        load: new Tally<AppName>().set('web', over.rate ?? 20),
        dice: { next: () => 0.5 },
        cluster: { isUp: over.up ?? (() => true), network: { reachable: over.reachable ?? (() => true), loss: over.loss ?? 0 } },
        city: {
            fleet: { instances: new Map(instances.map((i) => [i.name, i])), readyCount: instances.length, pending: 0 },
            containersOn: () => ({ running: containers })
        }
    } as unknown as ServingProps;
    return new Serving(props);
};
const run = (serving: Serving, seconds: number) => {
    for (let now = 0; now < seconds * 1000; now += 100) serving.tick(now);
};

describe('Serving', () => {
    it('serves what an instance can carry, and turns away what it cannot', () => {
        const serving = make({ rate: 20 });
        run(serving, 3);

        expect(serving.served).toBeGreaterThan(0);
        expect(serving.failed).toBeGreaterThan(0);
        expect(serving.served + serving.failed).toBeGreaterThanOrEqual(55);
    });

    it('serves all of a light load', () => {
        const serving = make({ rate: 5 });
        run(serving, 3);

        expect(serving.failed).toBe(0);
        expect(serving.recent.success).toBe(1);
    });

    it('fails everything when the instance is down, cut off, hung or not ready', () => {
        for (const over of [
            { up: (id: string) => !id.startsWith('worker') },
            { reachable: () => false },
            { hung: true },
            { instances: [{ name: 'web-1', app: 'web' as const, node: 'worker-a-1', ready: false }] }
        ]) {
            const serving = make({ ...over, rate: 5 });
            run(serving, 2);

            expect(serving.served).toBe(0);
            expect(serving.failed).toBeGreaterThan(0);
        }
    });

    it('fails everything when there is no edge to arrive at, because nothing arrives', () => {
        const serving = make({ up: () => false });
        run(serving, 2);

        expect(serving.served + serving.failed).toBe(0);
    });

    it('counts a request with no instance of its app as failed', () => {
        const serving = make({ instances: [] });
        run(serving, 1);

        expect(serving.served).toBe(0);
        expect(serving.failed).toBeGreaterThan(0);
    });

    it('keeps a sample of what happened each half second, and no more than a minute of them', () => {
        const serving = make({ rate: 5 });
        run(serving, 90);

        expect(serving.history.length).toBe(120);
        expect(serving.history.at(-1)!.ready).toBe(1);
    });

    it('shows only the last half second of requests for drawing', () => {
        const serving = make({ rate: 5 });
        run(serving, 3);

        expect(serving.shown.every((s) => 3000 - s.at < 700)).toBe(true);
    });
});
