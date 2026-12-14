import { describe, expect, it } from 'vitest';
import type { RaftNode } from '#lib/sims/system';
import { Safety } from './safety';

describe('the safety checks themselves', () => {
	const leader = (term: number, id: string, log: { term: number; id: string }[] = []) =>
		({ term, id, log }) as unknown as RaftNode;
	const entry = (term: number, id: string) => ({ term, id });

	it('stay quiet for a lawful history', () => {
		const safety = new Safety();
		safety.elected(leader(1, 'a'));
		safety.committed(1, entry(1, 'c1'));
		safety.committed(1, entry(1, 'c1'));
		safety.granted('scheduler', 1, 'x');
		safety.granted('scheduler', 1, 'x');
		safety.elected(leader(2, 'b', [entry(1, 'c1')]));
		expect(safety.broken.size).toBe(0);
	});

	it.each([
		['one-leader', (s: Safety) => [s.elected(leader(1, 'a')), s.elected(leader(1, 'b'))]],
		[
			'committed-stays',
			(s: Safety) => [s.committed(1, entry(1, 'c1')), s.committed(1, entry(2, 'c2'))]
		],
		[
			'committed-stays',
			(s: Safety) => [s.committed(1, entry(1, 'c1')), s.elected(leader(2, 'b'))]
		],
		['one-holder', (s: Safety) => [s.granted('l', 1, 'x'), s.granted('l', 1, 'y')]],
		['capacity', (s: Safety) => [s.check('capacity', false, () => 'over')]]
	] as const)('notice %s being broken', (invariant, misbehave) => {
		const safety = new Safety();
		misbehave(safety);
		expect([...safety.broken.keys()]).toContain(invariant);
	});
});
