import { describe, expect, it } from 'vitest';
import { seeded } from '#lib/sims/system/random';
import { Workload } from './workload';

const make = (seed = 1) => new Workload({ random: seeded(seed) });
const many = (w: Workload, seconds = 20) => Array.from({ length: seconds }, () => w.arrivals(1000)).flat();

describe('Workload', () => {
    it('sends its rate a second in whole requests, and a fraction of one now and then', () => {
        const w = make();
        w.rate = 20;
        const counts = Array.from({ length: 30 }, () => w.arrivals(1000).length);

        expect(counts.reduce((a, b) => a + b, 0)).toBeGreaterThanOrEqual(600);
        expect(counts.every((c) => c === 20)).toBe(true);
        expect(make().arrivals(50).length).toBeLessThanOrEqual(2);
    });

    it('gives each request an id of its own, and a client and priority', () => {
        const requests = many(make());

        expect(new Set(requests.map((r) => r.id)).size).toBe(requests.length);
        expect(requests.every((r) => /^c\d+$/.test(r.client))).toBe(true);
        expect(new Set(requests.map((r) => r.priority))).toEqual(new Set(['critical', 'normal', 'bulk']));
    });

    it('is the same for the same seed', () => {
        expect(many(make(3))).toEqual(many(make(3)));
    });

    it('writes about the share it is told, none when none', () => {
        const none = make();
        none.writes = 0;
        expect(many(none).every((r) => r.op.kind === 'read')).toBe(true);
        const all = make();
        all.writes = 1;
        expect(many(all).every((r) => r.op.kind === 'write')).toBe(true);
    });

    it('marks poisoned writes with a bang, only when told to', () => {
        const w = make();
        w.writes = 1;
        expect(many(w).some((r) => r.id.endsWith('!'))).toBe(false);
        w.poison = 1;
        expect(many(w).every((r) => r.id.endsWith('!'))).toBe(true);
    });

    it('sends every read to one key when it is all skew', () => {
        const w = make();
        w.writes = 0;
        w.skew = 1;
        const keys = many(w).map((r) => (r.op.kind === 'read' ? r.op.key : ''));

        expect(new Set(keys)).toEqual(new Set(['count:hot']));
    });

    it('removes from a cart only what was put in, naming its tag', () => {
        const w = make(5);
        w.writes = 1;
        const writes = many(w, 60).flatMap((r) => (r.op.kind === 'write' ? [r.op.write] : []));
        const added = new Set(writes.flatMap((x) => (x.kind === 'add' ? [x.tag] : [])));
        const removed = writes.flatMap((x) => (x.kind === 'remove' ? x.seen : []));

        expect(removed.length).toBeGreaterThan(0);
        expect(removed.every((tag) => added.has(tag))).toBe(true);
    });
});
