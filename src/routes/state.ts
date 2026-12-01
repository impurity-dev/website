import { writable } from 'svelte/store';

export type AppState = {
	/** `CHOOSE`: picking between the plain résumé and the terminal; the rest is the latter. */
	status: 'CHOOSE' | 'BOOT' | 'SCAN' | 'READY';
	username: string | null;
};
export const STATE_KEY = 'state';

const load = (): AppState => {
	if (typeof window === 'undefined') {
		return { status: 'CHOOSE', username: null };
	}

	const raw = sessionStorage.getItem(STATE_KEY);
	if (!raw) return { status: 'CHOOSE', username: null };

	try {
		const saved = JSON.parse(raw) as AppState;
		// anything else (including state saved by an older build) starts over
		const valid =
			saved?.status === 'BOOT' ||
			saved?.status === 'SCAN' ||
			(saved?.status === 'READY' && !!saved.username);
		return valid ? saved : { status: 'CHOOSE', username: null };
	} catch {
		return { status: 'CHOOSE', username: null };
	}
};

export const appState = writable<AppState>(load());

/**
 * Whether the visitor has picked the terminal version since this page was loaded. Never
 * saved: every fresh load offers the choice again, so the server and the browser draw the
 * same first screen and it cannot vanish while being read. Choosing it starts a new visit.
 */
export const entered = writable(false);
