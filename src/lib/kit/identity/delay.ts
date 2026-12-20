import { Lifecycle } from '#lib/core/lifecycle/lifecycle';

/**
 * Pauses for a sequence that can be called off. After `dispose` a pause never settles, which
 * parks what awaits it for garbage collection, and the timers are cleared.
 */
export class Delay extends Lifecycle {
    private cancelled = false;

    constructor() {
        super();
        this.ownSubscriber(() => (this.cancelled = true));
    }

    sleep = (ms: number) =>
        new Promise<void>((resolve) => {
            if (this.cancelled) return;
            const id = setTimeout(resolve, ms);
            this.ownSubscriber(() => clearTimeout(id));
        });
}
