import { afterEach, describe, expect, it, vi } from 'vitest';
import { Settings } from './settings';

describe('Settings', () => {
	afterEach(() => vi.unstubAllGlobals());

	it('asks the query it was given for reduced motion', () => {
		const asked: string[] = [];
		const settings = new Settings({ matches: (q) => (asked.push(q), true) });
		expect(settings.reducedMotion).toBe(true);
		expect(asked).toEqual(['(prefers-reduced-motion: reduce)']);
	});
	it('is false in a browser with no matchMedia', () => {
		vi.stubGlobal('window', {});
		expect(new Settings().reducedMotion).toBe(false);
	});
	it.each([true, false])('follows the browser (%s)', (matches) => {
		vi.stubGlobal('window', { matchMedia: () => ({ matches }) });
		expect(new Settings().reducedMotion).toBe(matches);
	});
});
