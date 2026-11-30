import { describe, expect, it, vi } from 'vitest';
import { get } from 'svelte/store';

const loadState = async (stored?: string | null) => {
	vi.resetModules();
	if (stored !== undefined) {
		vi.stubGlobal('window', {});
		vi.stubGlobal('sessionStorage', { getItem: vi.fn(() => stored) });
	}
	return import('./state');
};

describe('appState', () => {
	it('starts at BOOT during SSR', async () => {
		const { appState } = await loadState();
		expect(get(appState)).toEqual({ status: 'BOOT', username: null });
	});

	it('starts at BOOT when nothing is stored', async () => {
		const { appState } = await loadState(null);
		expect(get(appState)).toEqual({ status: 'BOOT', username: null });
	});

	it('restores state from sessionStorage', async () => {
		const stored = { status: 'READY', username: 'neo' };
		const { appState, STATE_KEY } = await loadState(JSON.stringify(stored));

		expect(get(appState)).toEqual(stored);
		expect(sessionStorage.getItem).toHaveBeenCalledWith(STATE_KEY);
	});

	it('falls back to BOOT on corrupt storage', async () => {
		const { appState } = await loadState('{not json');
		expect(get(appState)).toEqual({ status: 'BOOT', username: null });
	});
});
