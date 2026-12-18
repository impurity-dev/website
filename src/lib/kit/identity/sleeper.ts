import { DisposableManager } from '#lib/engine/shared/disposable';

/**
 * Pauses for a sequence that can be called off. After `dispose` a pause never settles, which
 * parks what awaits it for garbage collection, and the timers are cleared.
 */
export class Sleeper {
	private readonly disposable = new DisposableManager();
	private cancelled = false;

	sleep = (ms: number) =>
		new Promise<void>((resolve) => {
			if (this.cancelled) return;
			const id = setTimeout(resolve, ms);
			this.disposable.addSubscriber(() => clearTimeout(id));
		});

	dispose = () => {
		this.cancelled = true;
		this.disposable.dispose();
	};
}
