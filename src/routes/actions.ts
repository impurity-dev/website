import { get } from 'svelte/store';
import { appState, entered } from './state';

/**
 * Take the terminal route. The first time on a page load it starts from the very top, boot
 * sequence and all; coming back to it afterwards carries on where it was. Returns true
 * for a fresh start.
 */
export const enterTerminal = () => {
	const fresh = !get(entered);
	entered.set(true);
	if (fresh) appState.set({ status: 'BOOT', username: null });
	return fresh;
};

export const grantAccess = (username: string) =>
	appState.update((s) => ({
		...s,
		username,
		status: 'READY'
	}));

export const startScan = () =>
	appState.update((s) => ({
		...s,
		status: 'SCAN'
	}));

export const reset = () => {
	entered.set(false);
	appState.set({
		status: 'CHOOSE',
		username: null
	});
};
