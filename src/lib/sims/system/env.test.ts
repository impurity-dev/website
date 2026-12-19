import { describe, expect, it } from 'vitest';
import { Audit, Env, Journeys, Metrics, type Outcome } from './env';

const outcome = (over: Partial<Outcome> = {}): Outcome => ({ id: 'r', priority: 'normal', kind: 'read', ok: true, stale: false, ms: 10, at: 0, ...over });

describe('Metrics', () => {
    it('counts what was served, failed and stale', () => {
        const m = new Metrics();
        m.record(outcome());
        m.record(outcome({ ok: false }));
        m.record(outcome({ stale: true }));

        expect([m.served, m.failed, m.stale]).toEqual([2, 1, 1]);
    });

    it('forgets what is older than its window', () => {
        const m = new Metrics();
        m.record(outcome({ at: 0 }));
        m.record(outcome({ at: 5_000 }));
        m.record(outcome({ at: 12_000 }));
        m.trim(12_000);

        expect(m.recent.map((o) => o.at)).toEqual([5_000, 12_000]);
        m.trim(100_000);
        expect(m.recent).toEqual([]);
    });

    it('reads a quantile of the times of what succeeded, by priority too', () => {
        const m = new Metrics();
        for (const ms of [10, 20, 30, 40]) m.record(outcome({ ms }));
        m.record(outcome({ ms: 999, ok: false }));
        m.record(outcome({ ms: 500, priority: 'bulk' }));

        expect(m.quantile(0, 'normal')).toBe(10);
        expect(m.quantile(0.99, 'normal')).toBe(40);
        expect(m.quantile(0.5, 'bulk')).toBe(500);
        expect(new Metrics().quantile(0.5)).toBe(0);
    });

    it('gives the share that failed, for all or one priority', () => {
        const m = new Metrics();
        m.record(outcome());
        m.record(outcome({ ok: false }));
        m.record(outcome({ ok: false, priority: 'bulk' }));

        expect(m.errorRate()).toBeCloseTo(2 / 3);
        expect(m.errorRate('bulk')).toBe(1);
        expect(m.errorRate('critical')).toBe(0);
    });
});

describe('Journeys', () => {
    it('follows a write, the first time it reaches each stage counting', () => {
        const j = new Journeys();
        j.born('w1', 'k', 5);
        j.reached('w1', 'acked', 10);
        j.reached('w1', 'acked', 99);
        j.reached('nobody', 'logged', 1);

        expect(j.get('w1')).toEqual({ id: 'w1', key: 'k', born: 5, acked: 10 });
    });

    it('keeps only the most recent', () => {
        const j = new Journeys();
        for (let i = 0; i < Journeys.KEEP + 5; i++) j.born(`w${i}`, 'k', i);

        expect(j.recent).toHaveLength(Journeys.KEEP);
        expect(j.get('w0')).toBeUndefined();
        expect(j.get(`w${Journeys.KEEP + 4}`)).toBeDefined();
    });
});

describe('Audit', () => {
    it('records each acknowledged write once', () => {
        const audit = new Audit();
        const write = { kind: 'increment', node: 'c', by: 1 } as const;
        audit.record('w1', 'k', write);
        audit.record('w1', 'k', write);
        audit.record('w2', 'k', write);

        expect(audit.acked.map((a) => a.id)).toEqual(['w1', 'w2']);
    });
});

describe('Env', () => {
    it('starts with its protections on, the broken versions none and a load for each app', () => {
        const env = new Env();

        expect(env.safeguards).toEqual({ idempotency: true, ordering: true });
        expect(env.broken.size).toBe(0);
        expect(env.fixed).toBe(false);
        expect(env.load.get('web')).toBeGreaterThan(0);
    });

    it('uses the records it is handed instead of making its own', () => {
        const metrics = new Metrics();

        expect(new Env({ metrics }).metrics).toBe(metrics);
    });
});
