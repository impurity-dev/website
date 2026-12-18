import { writable } from 'svelte/store';
import { StateMachine } from '#lib/core/state-machine';
import { buildAlias } from './alias';
import { token } from '#lib/core/scope';

export type ScanRequest = {
    alias: string;
    /** True when re-verifying an identity that already has an alias. */
    known: boolean;
};

type ScanInput =
    | { type: 'request'; alias?: string; random: () => number }
    /** The scan overlay has finished its sequence. */
    | { type: 'complete' }
    /** Taken off the screen unfinished: whoever was waiting for it hears nothing. */
    | { type: 'cancel' };

type Pending = { promise: Promise<string>; resolve: () => void };

/**
 * Whether a scan has the screen. There is only ever one: a request made during a scan joins
 * it, and finishing is only possible while one is under way.
 */
export class Scans {
    /** The scan in progress; `IdentityScan.svelte` is shown while this is set. */
    readonly request = writable<ScanRequest | null>(null);
    private pending: Pending | undefined;

    private readonly machine = new StateMachine<'idle' | 'running', ScanInput>({
        id: 'scan',
        initial: 'idle',
        states: {
            idle: {
                to: ['running'],
                on: {
                    request: ({ alias, random }) => {
                        const request: ScanRequest = {
                            alias: alias ?? buildAlias(random),
                            known: !!alias
                        };
                        let resolve!: () => void;
                        const promise = new Promise<string>((done) => (resolve = () => done(request.alias)));
                        this.pending = { promise, resolve };
                        this.request.set(request);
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
                        const finished = this.pending;
                        this.pending = undefined;
                        this.request.set(null);
                        finished?.resolve();
                        return 'idle';
                    },
                    cancel: () => {
                        this.pending = undefined;
                        this.request.set(null);
                        return 'idle';
                    }
                }
            }
        }
    });

    constructor() {
        this.machine.start();
    }

    get state() {
        return this.machine.state;
    }

    is = (state: 'idle' | 'running') => this.machine.is(state);

    /**
     * "Verify identity": runs the full-screen camera-flash scan and resolves with the alias.
     * Pass the current alias to re-confirm it; omit it to assign a new one. A call made while
     * a scan is already running joins that scan.
     */
    verify = (alias?: string, random: () => number = Math.random) => {
        this.machine.send({ type: 'request', alias, random });
        return this.pending!.promise;
    };

    /** Called by the scan overlay once its sequence has finished. */
    complete = (): void => void this.machine.send({ type: 'complete' });

    cancel = (): void => void this.machine.send({ type: 'cancel' });
}

export const SCANS = token<Scans>('scans');
