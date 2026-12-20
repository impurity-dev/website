import { Lifecycle } from '#lib/core/lifecycle/lifecycle';
import { writable } from 'svelte/store';
import type { GpuStatus } from './gpu';

export type GpuState = {
    /** None until the check has answered. */
    status: GpuStatus | undefined;
    checking: boolean;
};

/**
 * What the machine can draw before the visitor goes in: a store of the browser's answer, which the
 * chooser state's `needs` loads (`app/game/loading.ts`) and the page hands on with `set`.
 */
export class GpuCheck extends Lifecycle {
    private readonly state = writable<GpuState>({ status: undefined, checking: true });
    readonly subscribe = this.state.subscribe;

    /** Whether it is still being checked (for what cannot read the store). */
    get checking() {
        let now = true;
        this.state.subscribe((s) => (now = s.checking))();
        return now;
    }

    /** The answer, once it is loaded (none yet: still checking). */
    set = (status: GpuStatus | undefined) => this.state.set({ status, checking: !status });
}
