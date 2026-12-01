import { beforeEach, describe, expect, it } from 'vitest';
import { get } from 'svelte/store';
import { enterTerminal, grantAccess, reset, startScan } from './actions';
import { appState, entered } from './state';

describe('app actions', () => {
	beforeEach(() => reset());

	it('runs the boot sequence from the top every time the version is chosen', () => {
		appState.set({ status: 'READY', username: 'neo' });

		expect(enterTerminal()).toBe(true);

		expect(get(appState)).toEqual({ status: 'BOOT', username: null });
		expect(get(entered)).toBe(true);
	});

	it('carries on, without booting again, on coming back within the same visit', () => {
		enterTerminal();
		grantAccess('trinity');

		expect(enterTerminal()).toBe(false);

		expect(get(appState)).toEqual({ status: 'READY', username: 'trinity' });
	});

	it('reset returns to the chooser with no user', () => {
		appState.set({ status: 'READY', username: 'neo' });

		reset();

		expect(get(appState)).toEqual({ status: 'CHOOSE', username: null });
	});

	it('startScan moves to SCAN and keeps the username', () => {
		appState.set({ status: 'BOOT', username: 'neo' });

		startScan();

		expect(get(appState)).toEqual({ status: 'SCAN', username: 'neo' });
	});

	it('grantAccess stores the user and marks the app READY', () => {
		startScan();

		grantAccess('trinity');

		expect(get(appState)).toEqual({ status: 'READY', username: 'trinity' });
	});
});
