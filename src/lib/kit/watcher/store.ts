import { Watcher } from './watcher';

const browser = typeof window !== 'undefined';

/** Timed typing on an on-screen keyboard is unfair. */
const hasKeyboard = () => !browser || !window.matchMedia?.('(pointer: coarse)').matches;

/** The one Watcher, shared by the terminal, the HUD and the viewport. */
export const watcher = new Watcher({
	storage: browser ? window.sessionStorage : undefined,
	canChallenge: hasKeyboard
});
