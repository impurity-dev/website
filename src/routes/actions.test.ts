import { beforeEach, describe, expect, it } from 'vitest';
import { get } from 'svelte/store';
import { reset, setUsername, startLogin } from './actions';
import { appState } from './state';

describe('app actions', () => {
	beforeEach(() => reset());

	it('reset returns to BOOT with no user', () => {
		appState.set({ status: 'READY', username: 'neo' });

		reset();

		expect(get(appState)).toEqual({ status: 'BOOT', username: null });
	});

	it('startLogin moves to LOGIN and keeps the username', () => {
		appState.set({ status: 'BOOT', username: 'neo' });

		startLogin();

		expect(get(appState)).toEqual({ status: 'LOGIN', username: 'neo' });
	});

	it('setUsername stores the user and marks the app READY', () => {
		startLogin();

		setUsername('trinity');

		expect(get(appState)).toEqual({ status: 'READY', username: 'trinity' });
	});
});
