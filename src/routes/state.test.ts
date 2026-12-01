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
	it('starts at the chooser during SSR', async () => {
		const { appState } = await loadState();
		expect(get(appState)).toEqual({ status: 'CHOOSE', username: null });
	});

	it('starts at the chooser when nothing is stored', async () => {
		const { appState } = await loadState(null);
		expect(get(appState)).toEqual({ status: 'CHOOSE', username: null });
	});

	it('stays on the terminal route through a reload during boot', async () => {
		const { appState } = await loadState(JSON.stringify({ status: 'BOOT', username: null }));
		expect(get(appState).status).toBe('BOOT');
	});

	it('restores state from sessionStorage', async () => {
		const stored = { status: 'READY', username: 'neo' };
		const { appState, STATE_KEY } = await loadState(JSON.stringify(stored));

		expect(get(appState)).toEqual(stored);
		expect(sessionStorage.getItem).toHaveBeenCalledWith(STATE_KEY);
	});

	it.each(['{"status":"LOGIN","username":null}', '{"status":"READY","username":""}', 'null'])(
		'starts over on unusable saved state %s',
		async (stored) => {
			const { appState } = await loadState(stored);
			expect(get(appState)).toEqual({ status: 'CHOOSE', username: null });
		}
	);

	it('falls back to the chooser on corrupt storage', async () => {
		const { appState } = await loadState('{not json');
		expect(get(appState)).toEqual({ status: 'CHOOSE', username: null });
	});
});
