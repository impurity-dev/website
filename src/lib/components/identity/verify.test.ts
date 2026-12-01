import { get } from 'svelte/store';
import { describe, expect, it } from 'vitest';
import { seededRandom } from '$lib/test/random';
import { generateAlias } from './alias';
import { completeScan, scanRequest, verifyIdentity } from './verify';

describe('generateAlias', () => {
	it('builds a handle with no spaces', () => {
		const random = seededRandom(7);
		for (let i = 0; i < 50; i++) {
			expect(generateAlias(random)).toMatch(/^[a-z]+_[a-z]+\.[0-9a-f]{2}$/);
		}
	});

	it('stays in range at the extremes of random', () => {
		expect(generateAlias(() => 0)).toBe('null_wraith.00');
		expect(generateAlias(() => 0.999999)).toBe('glitch_signal.ff');
	});
});

describe('verifyIdentity', () => {
	it('assigns a new alias and resolves when the scan completes', async () => {
		const result = verifyIdentity(undefined, () => 0);
		expect(get(scanRequest)).toEqual({ alias: 'null_wraith.00', known: false });

		completeScan();
		await expect(result).resolves.toBe('null_wraith.00');
		expect(get(scanRequest)).toBeNull();
	});

	it('keeps the alias when re-verifying, and joins a scan already running', async () => {
		const first = verifyIdentity('hollow_moth.3f');
		const second = verifyIdentity();
		expect(second).toBe(first);
		expect(get(scanRequest)).toEqual({ alias: 'hollow_moth.3f', known: true });

		completeScan();
		await expect(first).resolves.toBe('hollow_moth.3f');
	});

	it('ignores completion when nothing is pending', () => {
		completeScan();
		expect(get(scanRequest)).toBeNull();
	});
});
