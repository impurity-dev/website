import { describe, expect, it } from 'vitest';
import { City } from '#lib/sims/system/city';
import { Vitals, STUCK } from './vitals';
import { integration } from '#lib/_test/integration';

const cacheOf = (city: City) => city.of('cache')[0];

const run = (city: City, signs: Vitals, seconds: number) => {
    for (let i = 0; i < seconds * 10; i++) {
        city.run(100);
        signs.watch();
    }
};

describe('the signs the city shows', () => {
    it('show no hot key at the usual spread, and one when most reads go to a key', () => {
        const city = new City({ seed: 5 });
        const signs = new Vitals({ city });
        run(city, signs, 12);
        const usual = city.of('cache').map(signs.hotKey);
        expect(Math.max(...usual)).toBe(0);
        city.workload.skew = 0.9;
        run(city, signs, 12);
        expect(signs.hotKey(cacheOf(city))).toBeGreaterThan(0.3);
        expect(Math.max(...city.of('cache').map(signs.hotKey))).toBeGreaterThan(0.3);
    });

    it('show a dead cache as not hot', () => {
        const city = new City({ seed: 5 });
        const signs = new Vitals({ city });
        city.workload.skew = 0.9;
        run(city, signs, 10);
        city.world.kill(cacheOf(city));
        expect(signs.hotKey(cacheOf(city))).toBe(0);
    });

    integration('keep the partitions flowing while the city is well, and stuck when no pump holds a lease', () => {
        const city = new City({ seed: 7 });
        const signs = new Vitals({ city });
        city.workload.writes = 0.9;
        run(city, signs, 12);
        expect(signs.partitions().some((p) => p.stuck)).toBe(false);
        // the control plane loses its majority: no lease is renewed, no pump may move a record
        city.of('control').slice(0, 2).forEach(city.world.kill);
        run(city, signs, 30);
        expect(signs.partitions().some((p) => p.stuck)).toBe(true);
        city.world.repair();
        run(city, signs, 40);
        expect(signs.partitions().some((p) => p.stuck)).toBe(false);
    });

    it('count a term only when the control plane has a new one, and flash as it comes', () => {
        const city = new City({ seed: 9 });
        const signs = new Vitals({ city });
        run(city, signs, 12);
        const before = signs.control();
        expect(before.term).toBeGreaterThan(0);
        expect(before.led).toBe(true);
        expect(signs.newTerm()).toBe(0);
        run(city, signs, 5);
        expect(signs.control().term).toBe(before.term);
        const leader = city.controlLeader()!.self;
        city.world.kill(leader);
        run(city, signs, 8);
        const after = signs.control();
        expect(after.term).toBeGreaterThan(before.term);
        const next = city.controlLeader()!.self;
        expect(next).not.toBe(leader);
        expect(signs.crowned(next)).toBeGreaterThanOrEqual(0);
        expect(signs.crowned(leader)).toBe(0);
    });

    it('flash the new leader’s crown, then let it settle', () => {
        const city = new City({ seed: 9 });
        const signs = new Vitals({ city });
        run(city, signs, 12);
        const leader = city.controlLeader()!.self;
        expect(signs.crowned(leader)).toBe(0);
        city.world.kill(leader);
        let flashed = 0;
        for (let i = 0; i < 100; i++) {
            city.run(100);
            signs.watch();
            const next = city.controlLeader()?.self;
            if (next && next !== leader) flashed = Math.max(flashed, signs.crowned(next));
        }
        expect(flashed).toBeGreaterThan(0.5);
        run(city, signs, 5);
        expect(signs.crowned(city.controlLeader()!.self)).toBe(0);
    });

    it('know a dead letter only when one was set aside', () => {
        const city = new City({ seed: 3 });
        const signs = new Vitals({ city });
        run(city, signs, 10);
        expect(signs.deadLetters()).toBe(0);
        city.workload.poison = 0.5;
        city.workload.writes = 0.9;
        run(city, signs, 30);
        expect(signs.deadLetters()).toBeGreaterThan(0);
        expect(STUCK).toBeGreaterThan(0);
    });
});
