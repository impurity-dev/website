import { writable } from 'svelte/store';
import { Machine } from '#lib/core/machine';
import { generateAlias } from './alias';

export type ScanRequest = {
	alias: string;
	/** True when re-verifying an identity that already has an alias. */
	known: boolean;
};

/** The scan in progress; `IdentityScan.svelte` is shown while this is set. */
export const scanRequest = writable<ScanRequest | null>(null);

type ScanInput =
	| { type: 'request'; alias?: string; random: () => number }
	/** The scan overlay has finished its sequence. */
	| { type: 'complete' }
	/** Taken off the screen unfinished: whoever was waiting for it hears nothing. */
	| { type: 'cancel' };

let pending: { promise: Promise<string>; resolve: () => void } | undefined;

/**
 * Whether a scan has the screen. There is only ever one: a request made during a scan joins
 * it, and finishing is only possible while one is under way.
 */
export const scans = new Machine<'idle' | 'running', ScanInput>({
	id: 'scan',
	initial: 'idle',
	states: {
		idle: {
			to: ['running'],
			on: {
				request: ({ alias, random }) => {
					const request: ScanRequest = {
						alias: alias ?? generateAlias(random),
						known: !!alias
					};
					let resolve!: () => void;
					const promise = new Promise<string>(
						(done) => (resolve = () => done(request.alias))
					);
					pending = { promise, resolve };
					scanRequest.set(request);
					return 'running';
				}
			}
		},
		running: {
			to: ['idle'],
			on: {
				// asked again during a scan: the same one
				request: () => {},
				complete: () => {
					const finished = pending;
					pending = undefined;
					scanRequest.set(null);
					finished?.resolve();
					return 'idle';
				},
				cancel: () => {
					pending = undefined;
					scanRequest.set(null);
					return 'idle';
				}
			}
		}
	}
});
scans.start();

/**
 * "Verify identity": runs the full-screen camera-flash scan and resolves with the alias.
 * Pass the current alias to re-confirm it; omit it to assign a new one. A call made while
 * a scan is already running joins that scan.
 */
export const verifyIdentity = (alias?: string, random: () => number = Math.random) => {
	scans.send({ type: 'request', alias, random });
	return pending!.promise;
};

/** Called by the scan overlay once its sequence has finished. */
export const completeScan = () => void scans.send({ type: 'complete' });

export const cancelScan = () => void scans.send({ type: 'cancel' });
