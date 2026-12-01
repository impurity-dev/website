import { writable } from 'svelte/store';
import { generateAlias } from './alias';

export type ScanRequest = {
	alias: string;
	/** True when re-verifying an identity that already has an alias. */
	known: boolean;
};

/** The scan in progress; `IdentityScan.svelte` is shown while this is set. */
export const scanRequest = writable<ScanRequest | null>(null);

let pending: { promise: Promise<string>; resolve: () => void } | undefined;

/**
 * "Verify identity": runs the full-screen camera-flash scan and resolves with the alias.
 * Pass the current alias to re-confirm it; omit it to assign a new one. A call made while
 * a scan is already running joins that scan.
 */
export const verifyIdentity = (alias?: string, random: () => number = Math.random) => {
	if (pending) return pending.promise;

	const request: ScanRequest = { alias: alias ?? generateAlias(random), known: !!alias };
	let resolve!: () => void;
	const promise = new Promise<string>((done) => (resolve = () => done(request.alias)));
	pending = { promise, resolve };
	scanRequest.set(request);
	return promise;
};

/** Called by the scan overlay once its sequence has finished. */
export const completeScan = () => {
	const finished = pending;
	if (!finished) return;
	pending = undefined;
	scanRequest.set(null);
	finished.resolve();
};
