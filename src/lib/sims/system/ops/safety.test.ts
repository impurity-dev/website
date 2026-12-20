import { describe, expect, it } from 'vitest';
import type { RaftNode } from '#lib/sims/system/consensus/raft';
import { Safety } from './safety';

describe('the safety checks themselves', () => {
    const leader = (term: number, id: string, log: { term: number; id: string }[] = []) => ({ term, id, log }) as unknown as RaftNode;
    const entry = (term: number, id: string) => ({ term, id });

    it('stay quiet for a lawful history', () => {
        const safety = new Safety();
        safety.elected('g', leader(1, 'a'));
        expect(safety.committed('g', 1, entry(1, 'c1'))).toBe(true);
        expect(safety.committed('g', 1, entry(1, 'c1'))).toBe(false);
        safety.granted('lease', 1, 'x');
        safety.granted('lease', 1, 'x');
        safety.elected('g', leader(2, 'b', [entry(1, 'c1')]));
        expect(safety.broken.size).toBe(0);
        expect(safety.has('g', 'c1')).toBe(true);
        expect(safety.has('g', 'nope')).toBe(false);
        expect(safety.has('other', 'c1')).toBe(false);
    });

    it.each([
        ['one-leader', (s: Safety) => [s.elected('g', leader(1, 'a')), s.elected('g', leader(1, 'b'))]],
        ['committed-stays', (s: Safety) => [s.committed('g', 1, entry(1, 'c1')), s.committed('g', 1, entry(2, 'c2'))]],
        ['committed-stays', (s: Safety) => [s.committed('g', 1, entry(1, 'c1')), s.elected('g', leader(2, 'b'))]],
        ['committed-stays', (s: Safety) => [s.committed('g', 3, entry(1, 'c1'))]],
        ['one-holder', (s: Safety) => [s.granted('l', 1, 'x'), s.granted('l', 1, 'y')]]
    ] as const)('notice %s being broken', (invariant, misbehave) => {
        const safety = new Safety();
        misbehave(safety);
        expect([...safety.broken.keys()]).toContain(invariant);
    });

    it('keeps each group’s history apart', () => {
        const safety = new Safety();
        safety.committed('a', 1, entry(1, 'x'));
        safety.committed('b', 1, entry(1, 'y'));
        expect(safety.broken.size).toBe(0);
        // two groups may each have a leader in term 1
        safety.elected('a', leader(1, 'n1', [entry(1, 'x')]));
        safety.elected('b', leader(1, 'n2', [entry(1, 'y')]));
        expect(safety.broken.size).toBe(0);
    });
});
