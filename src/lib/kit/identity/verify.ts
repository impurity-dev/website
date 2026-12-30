import { writable } from 'svelte/store';
import { State, StateMachine, type Handlers } from '#lib/core/machine/state-machine';
import { buildAlias } from './alias';
import { token } from '#lib/core/lifecycle/scope';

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

type ScanLine = 'idle' | 'running';

/** What a scan's states do to the screen: put one up, finish it, take it down unfinished. */
type ScanBody = {
    begin(asked: Extract<ScanInput, { type: 'request' }>): void;
    finish(): void;
    drop(): void;
};

type ScanIdleStateProps = { body: ScanBody };

class ScanIdleState extends State<ScanLine, ScanInput> {
    readonly to = ['running'] as const;
    override on: Handlers<ScanLine, ScanInput>;

    constructor(props: ScanIdleStateProps) {
        super();
        this.on = {
            request: (asked) => {
                props.body.begin(asked);
                return 'running';
            }
        };
    }
}

type ScanRunningStateProps = { body: ScanBody };

class ScanRunningState extends State<ScanLine, ScanInput> {
    readonly to = ['idle'] as const;
    override on: Handlers<ScanLine, ScanInput>;

    constructor(props: ScanRunningStateProps) {
        super();
        this.on = {
            // asked again during a scan: the same one
            request: () => {},
            complete: () => {
                props.body.finish();
                return 'idle';
            },
            cancel: () => {
                props.body.drop();
                return 'idle';
            }
        };
    }
}

type ScanMachineProps = { body: ScanBody };

/** Whether a scan is on the screen. */
class ScanMachine extends StateMachine<ScanLine, ScanInput> {
    constructor(props: ScanMachineProps) {
        super({ id: 'scan', initial: 'idle', states: { idle: new ScanIdleState({ body: props.body }), running: new ScanRunningState({ body: props.body }) } });
    }
}

/**
 * Whether a scan has the screen. There is only ever one: a request made during a scan joins
 * it, and finishing is only possible while one is under way.
 */
export class Scans {
    /** The scan in progress; `IdentityScan.svelte` is shown while this is set. */
    readonly request = writable<ScanRequest | null>(null);
    private pending: Pending | undefined;

    private readonly machine = new ScanMachine({
        body: {
            begin: ({ alias, random }) => {
                const request: ScanRequest = {
                    alias: alias ?? buildAlias(random),
                    known: !!alias
                };
                let resolve!: () => void;
                const promise = new Promise<string>((done) => (resolve = () => done(request.alias)));
                this.pending = { promise, resolve };
                this.request.set(request);
            },
            finish: () => {
                const finished = this.pending;
                this.pending = undefined;
                this.request.set(null);
                finished?.resolve();
            },
            drop: () => {
                this.pending = undefined;
                this.request.set(null);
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
