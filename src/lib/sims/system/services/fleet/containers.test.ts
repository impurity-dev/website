import { describe, expect, it } from 'vitest';
import { CONTAINER, Containers } from './containers';

const order = { name: 'web-1', app: 'web', version: 'v1' } as const;
const fine = () => false;

describe('Containers', () => {
    it('starts what it is told to, and is ready only after a while running', () => {
        const c = new Containers();
        c.sync(0, 1, [order]);
        expect(c.report()).toEqual([{ name: 'web-1', phase: 'Starting', ready: false, restarts: 0 }]);
        c.tick(CONTAINER.startTime, fine);
        expect(c.running.find('web-1')!.phase).toBe('Running');
        c.tick(CONTAINER.startTime + CONTAINER.readyAfter, fine);

        expect(c.running.find('web-1')!.ready).toBe(true);
    });

    it('stops what it is no longer told to run, and ignores orders older than the newest', () => {
        const c = new Containers();
        c.sync(0, 5, [order]);
        c.sync(1, 3, []);
        expect(c.running.has('web-1')).toBe(true);
        c.sync(2, 6, []);

        expect(c.running.has('web-1')).toBe(false);
    });

    it('backs off longer each time a version crashes, up to a cap', () => {
        const c = new Containers();
        c.sync(0, 1, [order]);
        let now = 0;
        const gaps: number[] = [];
        for (let crash = 0; crash < 8; crash++) {
            now += CONTAINER.startTime;
            c.tick(now, () => true);
            const looping = c.running.find('web-1')!;
            gaps.push(looping.retryAt - now);
            now = looping.retryAt;
            c.tick(now, () => true);
        }

        expect(gaps[1]).toBe(gaps[0] * 2);
        expect(Math.max(...gaps)).toBe(CONTAINER.backoffCap);
        expect(c.running.find('web-1')!.restarts).toBeGreaterThanOrEqual(8);
    });

    it('counts a restart each time one is made', () => {
        const c = new Containers();
        c.sync(0, 1, [order]);

        expect(c.tick(CONTAINER.startTime, () => true)).toBe(1);
        expect(c.tick(CONTAINER.startTime + 1, () => true)).toBe(0);
    });

    it('lets a slow machine take longer to start', () => {
        const c = new Containers();
        c.sync(0, 1, [order]);
        c.tick(CONTAINER.startTime, fine, 3);

        expect(c.running.find('web-1')!.phase).toBe('Starting');
    });

    it('fails readiness of a hung one, then restarts it, and cannot hang it twice', () => {
        const c = new Containers();
        c.sync(0, 1, [order]);
        c.tick(CONTAINER.startTime, fine);
        c.tick(CONTAINER.startTime + CONTAINER.readyAfter, fine);
        const t = 10_000;
        expect(c.hang('web-1', t)).toBe(true);
        expect(c.hang('web-1', t)).toBe(false);
        expect(c.hang('none', t)).toBe(false);
        c.tick(t + CONTAINER.unreadyAfter, fine);
        expect(c.running.find('web-1')!.ready).toBe(false);
        c.tick(t + CONTAINER.killAfter, fine);

        expect(c.running.find('web-1')).toMatchObject({ phase: 'Starting', restarts: 1, hungAt: undefined });
    });

    it('comes back with nothing running after a reset', () => {
        const c = new Containers();
        c.sync(0, 4, [order]);
        c.reset();

        expect(c.report()).toEqual([]);
        c.sync(0, 1, [order]);
        expect(c.running.has('web-1')).toBe(true);
    });
});
