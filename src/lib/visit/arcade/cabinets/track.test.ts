import { describe, expect, it } from 'vitest';
import { COMMIT, ELECTION_SECONDS, HEAL_SECONDS, LAP_SECONDS, NODES, Track } from './track';

const run = (t: Track, seconds: number) => {
    for (let i = 0; i < seconds * 10; i++) t.tick(0.1);
};

describe('the kart track', () => {
    it('commits a lap once a quorum has crossed the line', () => {
        const t = new Track();
        run(t, LAP_SECONDS * 1.2);
        expect(t.snapshot().committed).toBe(1);
        expect(t.snapshot().state).toBe('steady');
        expect(t.snapshot().karts).toHaveLength(NODES);
    });

    it('repeats exactly: no randomness', () => {
        const a = new Track();
        const b = new Track();
        run(a, 30);
        run(b, 30);
        expect(a.snapshot()).toEqual(b.snapshot());
    });

    it('stalls when the leader dies, then elects a new one', () => {
        const t = new Track();
        run(t, 2);
        t.kill();
        expect(t.snapshot().state).toBe('electing');
        expect(t.snapshot().leader).toBeUndefined();
        const before = t.snapshot().committed;
        run(t, ELECTION_SECONDS - 1);
        expect(t.snapshot().committed).toBe(before);
        run(t, 2);
        expect(t.snapshot().state).toBe('steady');
        expect(t.snapshot().leader).toBe(1);
        run(t, LAP_SECONDS * 2);
        expect(t.snapshot().committed).toBeGreaterThan(before);
    });

    it('never commits without a quorum alive', () => {
        const t = new Track();
        t.kill(1);
        t.kill(2);
        t.kill(3);
        run(t, LAP_SECONDS * 3);
        expect(t.snapshot().committed).toBe(0);
        expect(t.snapshot().karts.filter((k) => k.alive).length).toBeLessThan(COMMIT);
    });

    it('lets the minority of a partition run laps that never commit', () => {
        const t = new Track();
        t.partition();
        expect(t.snapshot().state).toBe('partitioned');
        const minority = t.snapshot().karts.filter((k) => k.side === 1);
        expect(minority.length).toBe(NODES - COMMIT);
        run(t, LAP_SECONDS * 2.5);
        const s = t.snapshot();
        expect(s.committed).toBe(2);
        expect(s.karts.filter((k) => k.side === 1).every((k) => k.progress > s.committed)).toBe(true);
    });

    it('elects on the larger side when the leader is cut off', () => {
        const t = new Track();
        t.kill(); // 0 dies, 1 will lead
        run(t, ELECTION_SECONDS + 1);
        t.partition();
        run(t, ELECTION_SECONDS + 1);
        const s = t.snapshot();
        expect(s.leader).toBeDefined();
        expect(s.karts[s.leader!].side).toBe(0);
    });

    it('heals back to steady with everyone alive and caught up', () => {
        const t = new Track();
        t.partition();
        t.kill(4);
        run(t, LAP_SECONDS * 2);
        t.heal();
        expect(t.snapshot().state).toBe('healing');
        run(t, HEAL_SECONDS + 0.5);
        const s = t.snapshot();
        expect(s.state).toBe('steady');
        expect(s.karts.every((k) => k.alive && k.side === 0)).toBe(true);
        expect(s.karts.every((k) => k.progress >= s.committed)).toBe(true);
    });

    it('retry drops the leader’s side back to the last committed lap', () => {
        const t = new Track();
        t.partition();
        run(t, LAP_SECONDS * 0.5);
        t.retry();
        expect(
            t
                .snapshot()
                .karts.filter((k) => k.side === 0)
                .every((k) => k.progress === 0)
        ).toBe(true);
    });
});
