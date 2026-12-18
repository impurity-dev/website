import { Lifecycle } from '#lib/core/lifecycle';
import { writable } from 'svelte/store';
import { withDefaults, type Resolved } from '#lib/core/props';
import { gpuStatus, type Gpu, type GpuStatus } from './gpu';

/** The least time the card stays unanswered while it checks, so a fast answer does not flicker. */
const CHECK_BUFFER_MS = 900;

export type GpuState = {
    /** None until every check has answered. */
    status: GpuStatus | undefined;
    checking: boolean;
};

export type GpuCheckProps = {
    /** The browser's GPU entry point, if it has one. */
    gpu?: () => Gpu | undefined;
    /** The least time the check shows as checking, so the page does not flash. */
    bufferMs?: number;
};

const DEFAULTS = {
    gpu: (): Gpu | undefined => (navigator as Navigator & { gpu?: Gpu }).gpu,
    bufferMs: CHECK_BUFFER_MS
} satisfies Partial<GpuCheckProps>;

/** Asks the machine what it can draw before the visitor goes in; a store of what it has found. */
export class GpuCheck extends Lifecycle {
    private readonly state = writable<GpuState>({ status: undefined, checking: true });
    readonly subscribe = this.state.subscribe;

    private readonly props: Resolved<GpuCheckProps, typeof DEFAULTS>;

    constructor(props: GpuCheckProps = {}) {
        super();
        this.props = withDefaults(props, DEFAULTS);
    }

    /** Whether it is still being checked (for what cannot read the store). */
    get checking() {
        let now = true;
        this.state.subscribe((s) => (now = s.checking))();
        return now;
    }

    start = () => {
        let live = true;
        this.ownSubscriber(() => (live = false));
        let timeout: ReturnType<typeof setTimeout>;
        const buffer = new Promise((done) => (timeout = setTimeout(done, this.props.bufferMs)));
        this.ownSubscriber(() => clearTimeout(timeout));
        void Promise.all([gpuStatus(this.props.gpu()), buffer]).then(([status]) => {
            if (live) this.state.set({ status, checking: false });
        });
    };
}
