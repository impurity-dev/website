import { describe, expect, it } from 'vitest';
import { createWalker } from './walker';

describe('walking the city', () => {
	it('starts at the harbour and goes only to the next ward along a street', () => {
		const w = createWalker();
		expect(w.at).toBe('harbour');
		expect(w.go('ledger-quarter')).toBe(false);
		expect(w.at).toBe('harbour');
		expect(w.go('edge')).toBe(true);
		expect(w.at).toBe('edge');
		expect(w.go('service-row')).toBe(true);
	});

	it('follows the whole first visit, ward by ward', () => {
		const w = createWalker();
		for (const next of [
			'edge',
			'service-row',
			'cache-market',
			'ledger-quarter',
			'canals',
			'derived-yards'
		] as const)
			expect(w.go(next), next).toBe(true);
		// back along the same streets
		expect(w.go('canals')).toBe(true);
		expect(w.go('bridgehead')).toBe(true);
	});

	it('never walks to the west region, which is only entered in the Blackout', () => {
		const w = createWalker();
		for (const next of [
			'edge',
			'service-row',
			'cache-market',
			'ledger-quarter',
			'canals',
			'bridgehead'
		] as const)
			w.go(next);
		expect(w.go('west-bank')).toBe(false);
		expect(w.at).toBe('bridgehead');
	});

	it('goes back to the harbour for a fresh visit', () => {
		const w = createWalker();
		w.go('edge');
		w.reset();
		expect(w.at).toBe('harbour');
	});
});
