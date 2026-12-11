import { writable } from 'svelte/store';
import { DisposableManager } from '$lib/engine/shared/disposable';
import { gpuStatus, type Gpu, type GpuStatus } from './gpu';

/** The least time the card stays unanswered while it checks, so a fast answer does not flicker. */
const CHECK_BUFFER_MS = 900;

export type GpuState = {
	/** None until every check has answered. */
	status: GpuStatus | undefined;
	checking: boolean;
};

/** Asks the machine what it can draw before the visitor goes in; a store of what it has found. */
export class GpuCheck {
	private readonly disposable = new DisposableManager();
	private readonly state = writable<GpuState>({ status: undefined, checking: true });
	readonly subscribe = this.state.subscribe;

	constructor(
		private readonly gpu: () => Gpu | undefined = () =>
			(navigator as Navigator & { gpu?: Gpu }).gpu,
		private readonly bufferMs = CHECK_BUFFER_MS
	) {}

	/** Whether it is still being checked (for what cannot read the store). */
	get checking() {
		let now = true;
		this.state.subscribe((s) => (now = s.checking))();
		return now;
	}

	start = () => {
		let live = true;
		this.disposable.addSubscriber(() => (live = false));
		let timeout: ReturnType<typeof setTimeout>;
		const buffer = new Promise((done) => (timeout = setTimeout(done, this.bufferMs)));
		this.disposable.addSubscriber(() => clearTimeout(timeout));
		void Promise.all([gpuStatus(this.gpu()), buffer]).then(([status]) => {
			if (live) this.state.set({ status, checking: false });
		});
	};

	dispose = () => this.disposable.dispose();
}
